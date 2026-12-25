package game

import (
	"fmt"
	"hash/fnv"
	"math"
	"slices"
	"strings"
	"unicode"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Each side of the world has its own tongue. What someone of the other side
// says comes out in theirs, and each word becomes clear once it is learned: by
// living among them, talking, taking classes or studying a primer. Trading
// goes by pointing at things; teaching doesn't.

// Tongue is what a player knows of the tongue of the other side, and what they
// did about it today.
type Tongue struct {
	Knows float64 // 0 to 100, which is fluent
	Day   int     `json:",omitempty"`
	Lived float64 `json:",omitempty"` // earned today by being around
	Heard float64 `json:",omitempty"` // and from what other players say
	Met   []int   `json:",omitempty"` // who they talked to today
	Class bool    `json:",omitempty"`
	Read  bool    `json:",omitempty"`
}

const (
	fluent     = 100.0
	explains   = 50.0 // enough to teach and to be taught
	perDay     = 6.0  // for a whole day among them
	perTalk    = 1.0
	perClass   = 8.0
	perPrimer  = 10.0
	perHeard   = 0.5
	heardLimit = 4.0
	amongThem  = 900.0
	earshot    = 420.0
)

var tongueNames = [...]string{"língua do Oeste", "língua do Leste"}

var primers = map[ItemID]tilemap.Side{ItemWestPrimer: tilemap.West, ItemEastPrimer: tilemap.East}

func primerOf(s tilemap.Side) ItemID {
	if s == tilemap.East {
		return ItemEastPrimer
	}
	return ItemWestPrimer
}

// speaks is how much of the tongue of a side a player knows, 0 to 100.
func (p *Player) speaks(s tilemap.Side) float64 {
	if p.Life.Side == s {
		return fluent
	}
	return p.Life.Tongue.Knows
}

// between is how well two players understand each other: in the tongue of
// either, whichever goes better.
func between(p, q *Player) float64 {
	return max(p.understands(q.Life.Side), q.understands(p.Life.Side))
}

// tongueToday is a player's Tongue, with the day's counts started again if it
// is a new one.
func (w *World) tongueToday(p *Player) *Tongue {
	t := &p.Life.Tongue
	if d := w.Day(); t.Day != d {
		*t = Tongue{Knows: t.Knows, Day: d}
	}
	return t
}

// learnWords makes a player know more of the other side's tongue.
func (w *World) learnWords(p *Player, n float64) {
	t := &p.Life.Tongue
	if t.Knows >= fluent || n <= 0 {
		return
	}
	other := 1 - p.Life.Side
	before := t.Knows
	t.Knows = min(fluent, t.Knows+n)
	if math.Floor(before) != math.Floor(t.Knows) {
		p.knowDirty = true
	}
	for _, m := range [...]float64{explains, fluent} {
		if before < m && t.Knows >= m {
			if m == fluent {
				w.sendSysMsg(p, "Você ficou fluente na "+tongueNames[other]+"!")
			} else {
				w.sendSysMsg(p, "Você já entende metade da "+tongueNames[other]+". Dá para ensinar e aprender com eles.")
			}
			w.savePlayer(p)
			return
		}
	}
	for _, word := range firstWords {
		if n := wordRank(word); n >= before && n < t.Knows {
			w.sendSysMsg(p, fmt.Sprintf("Palavra nova na %s: “%s” quer dizer “%s”.", tongueNames[other], foreign(word, other), word))
			return
		}
	}
}

// firstWords are those worth telling someone they have just learned.
var firstWords = strings.Fields("fogo água noite dia lua sol pedra madeira peixe pão carne casa cabana amigo clã medo frio fome sono caça lobo urso cavalo galinha " +
	"terra céu mar rio floresta montanha neve chuva raio vento barco faca lança arco corda pote barro ferro cobre ouro sal erva flor trigo semente colheita livro " +
	"palavra nome mão olho pé velho criança mãe pai irmão festa canção guerra paz caminho longe perto bom mau grande pequeno obrigado cuidado venha durma coma beba troca")

// wordRank says when a word is learned: once a player knows more than that.
func wordRank(word string) float64 {
	h := fnv.New32a()
	h.Write([]byte(strings.ToLower(word)))
	return float64(h.Sum32()%9973) / 9973 * fluent
}

var syllables = [...][]string{
	tilemap.West: strings.Fields("bra thor vel skar hild gun drak fen rolf lund stig mar nor kjel varg heim ulf grim sten brok hal dag rún eld sval"),
	tilemap.East: strings.Fields("ka shi mo ri na ko yu ha to mi zu sa ra ke no tsu be hi do mei jin ryo kai sen"),
}

// foreign is a word in the tongue of a side. Always the same for each word.
func foreign(word string, s tilemap.Side) string {
	h := fnv.New32a()
	h.Write([]byte(strings.ToLower(word)))
	n, list := h.Sum32(), syllables[s]
	long := 2
	if s == tilemap.West {
		long = 4
	}
	size := min(4, 1+(len([]rune(word))-1)/long)
	out, last := "", ""
	for range size {
		n = n*2654435761 + 40503
		i := n >> 8 % uint32(len(list))
		if list[i] == last {
			i = (i + 1) % uint32(len(list))
		}
		last = list[i]
		out += last
	}
	r := []rune(out)
	if first := []rune(word)[0]; unicode.IsUpper(first) {
		r[0] = unicode.ToUpper(r[0])
	}
	return string(r)
}

// inTongue is how something said in the tongue of a side sounds to someone who
// knows that much of it.
func inTongue(text string, s tilemap.Side, knows float64) string {
	if knows >= fluent {
		return text
	}
	var b strings.Builder
	r := []rune(text)
	for i := 0; i < len(r); {
		j := i
		for j < len(r) && unicode.IsLetter(r[j]) {
			j++
		}
		if j == i {
			b.WriteRune(r[i])
			i++
			continue
		}
		word := string(r[i:j])
		if wordRank(word) >= knows {
			word = foreign(word, s)
		}
		b.WriteString(word)
		i = j
	}
	return b.String()
}

// --- Learning it ---

// tickTongues: whoever is among people of the other side picks up words. Runs
// once a second.
func (w *World) tickTongues() {
	const daySeconds = DayLengthTicks / 20
	for _, p := range w.players {
		if !p.Life.Began || p.Away || p.Life.Tongue.Knows >= fluent {
			continue
		}
		among := false
		for _, n := range w.npcs {
			among = among || n.Here && n.Side != p.Life.Side && near(n.X, n.Y, p.X, p.Y, amongThem)
		}
		for _, q := range w.players {
			among = among || q.Life.Began && !q.Away && q.Life.Side != p.Life.Side && near(q.X, q.Y, p.X, p.Y, earshot)
		}
		if t := w.tongueToday(p); among && t.Lived < perDay {
			t.Lived += perDay / daySeconds
			w.learnWords(p, perDay/daySeconds)
		}
	}
}

// chatted counts a talk with someone of the other side, once a day for each.
func (w *World) chatted(p *Player, n *NPC) {
	if n.Side == p.Life.Side {
		return
	}
	if t := w.tongueToday(p); !slices.Contains(t.Met, n.ID) {
		t.Met = append(t.Met, n.ID)
		w.learnWords(p, perTalk)
	}
}

// classPrice is what the elder of the other side asks for a day's class.
var classPrice = ItemCount{ItemBerries, 6}

// tryClass: the elder teaches words, once a day.
func (w *World) tryClass(p *Player, npc int) {
	n := w.npcNear(p, npc)
	if n == nil || n.Role != RoleElder || p.speaks(n.Side) >= fluent {
		return
	}
	t := w.tongueToday(p)
	switch {
	case t.Class:
		w.sendSysMsg(p, "Chega de aula por hoje. Volte amanhã.")
	case p.Inventory[classPrice.Item] < classPrice.Count:
		w.sendSysMsg(p, fmt.Sprintf("A aula custa %d frutinhas.", classPrice.Count))
	default:
		t.Class = true
		p.take(classPrice.Item, classPrice.Count)
		w.sendInventory(p)
		w.drain(p, EnergyStudy)
		w.learnWords(p, perClass)
		w.sendTalk(p, n, "Repita comigo: fogo, água, pão, amigo. Muito bom! Amanhã tem mais.")
		w.savePlayer(p)
	}
}

// tryPrimer studies a book of words, a lesson a day.
func (w *World) tryPrimer(p *Player, item ItemID) {
	s := primers[item]
	switch t := w.tongueToday(p); {
	case p.speaks(s) >= fluent:
		w.sendSysMsg(p, "Você já fala a "+tongueNames[s]+". Dê este livro a quem precisa dele.")
	case !p.knows(KnowReading):
		w.sendSysMsg(p, "As figuras são bonitas, mas primeiro é preciso aprender a ler.")
	case t.Read:
		w.sendSysMsg(p, "Você já estudou a lição de hoje. Amanhã tem outra.")
	default:
		t.Read = true
		w.drain(p, EnergyStudy)
		w.learnWords(p, perPrimer)
		w.sendSysMsg(p, fmt.Sprintf("Você estudou a %s. Já sabe %d%%.", tongueNames[s], int(p.Life.Tongue.Knows)))
		w.savePlayer(p)
	}
}

// say sends what a player said to everyone, as each one understands it.
func (w *World) say(p *Player, from, text string) {
	for _, q := range w.players {
		msg := proto.ChatMsg{T: proto.TypeChatMsg, From: from, Text: text}
		if q != p && p.Life.Began && q.Life.Began && p.Life.Side != q.Life.Side {
			knows := between(p, q)
			msg.Text = inTongue(text, p.Life.Side, knows)
			msg.Foreign = knows < fluent
			if t := w.tongueToday(q); near(p.X, p.Y, q.X, q.Y, earshot) && t.Heard < heardLimit {
				t.Heard += perHeard
				w.learnWords(q, perHeard)
			}
		}
		w.send(q, msg)
	}
}
