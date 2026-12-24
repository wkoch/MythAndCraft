package game

import (
	"fmt"
	"strings"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// CropKind is what is planted. Stable on the wire, in the save and in the
// tile IDs (tilemap.CropTile).
type CropKind uint8

const (
	CropWheat CropKind = iota
	CropCarrot
	CropPotato
	CropStrawberry
	CropTomato
	CropCorn
	CropMelon
	CropPumpkin
	CropEggplant
	CropSunflower
	CropKale
	CropGarlic
)

// CropType is how a kind of plant behaves. Times count wet soil only; a day
// lasts 20 minutes.
type CropType struct {
	Seed, Item ItemID
	Name       string
	Seasons    []Season      // when it can be planted and grows
	Grow       time.Duration // from seed to harvest
	Again      time.Duration // from one harvest to the next; 0 = harvested once
	Yield      int

	seedPrice, price int
}

const allSeasons = 4

// cropTypes is indexed by CropKind. The numbers aim at a similar income per
// tile and day; plants that bear again or take longer ask for less work, and
// quick ones pay sooner.
var cropTypes = []CropType{
	CropWheat:      {ItemWheatSeed, ItemWheat, "Trigo", []Season{Spring, Summer, Autumn, Winter}, 10 * time.Minute, 0, 3, 5, 6},
	CropCarrot:     {ItemCarrotSeed, ItemCarrot, "Cenoura", []Season{Spring, Autumn}, 15 * time.Minute, 0, 2, 8, 15},
	CropPotato:     {ItemPotatoSeed, ItemPotato, "Batata", []Season{Spring}, 20 * time.Minute, 0, 3, 10, 12},
	CropStrawberry: {ItemStrawberrySeed, ItemStrawberry, "Morango", []Season{Spring}, 40 * time.Minute, 20 * time.Minute, 3, 45, 14},
	CropTomato:     {ItemTomatoSeed, ItemTomato, "Tomate", []Season{Summer}, 30 * time.Minute, 20 * time.Minute, 3, 35, 12},
	CropCorn:       {ItemCornSeed, ItemCorn, "Milho", []Season{Summer, Autumn}, 40 * time.Minute, 20 * time.Minute, 2, 40, 17},
	CropMelon:      {ItemMelonSeed, ItemMelon, "Melancia", []Season{Summer}, 60 * time.Minute, 0, 1, 40, 120},
	CropPumpkin:    {ItemPumpkinSeed, ItemPumpkin, "Abóbora", []Season{Autumn}, 60 * time.Minute, 0, 1, 45, 150},
	CropEggplant:   {ItemEggplantSeed, ItemEggplant, "Berinjela", []Season{Autumn}, 30 * time.Minute, 20 * time.Minute, 2, 35, 20},
	CropSunflower:  {ItemSunflowerSeed, ItemSunflower, "Girassol", []Season{Summer, Autumn}, 25 * time.Minute, 0, 1, 15, 45},
	CropKale:       {ItemKaleSeed, ItemKale, "Couve", []Season{Winter}, 20 * time.Minute, 0, 3, 12, 13},
	CropGarlic:     {ItemGarlicSeed, ItemGarlic, "Alho", []Season{Winter}, 30 * time.Minute, 0, 2, 15, 28},
}

// CropTypes returns every plant, by kind. Read-only.
func CropTypes() []CropType { return cropTypes }

func init() {
	for _, t := range cropTypes {
		buyPrices[t.Seed] = t.seedPrice
		sellPrices[t.Item] = t.price
	}
}

// CropForSeed returns the plant a seed grows into, if the item is a seed.
func CropForSeed(id ItemID) (CropKind, bool) {
	for k, t := range cropTypes {
		if t.Seed == id {
			return CropKind(k), true
		}
	}
	return 0, false
}

func (t *CropType) growsIn(s Season) bool {
	for _, x := range t.Seasons {
		if x == s {
			return true
		}
	}
	return false
}

// seasonsText says when it grows: "na primavera e no outono".
func (t *CropType) seasonsText() string {
	in := [...]string{"na primavera", "no verão", "no outono", "no inverno"}
	var out []string
	for _, s := range t.Seasons {
		out = append(out, in[s])
	}
	return strings.Join(out, " e ")
}

// seasonNews tells what the new season brings to the farms.
func (w *World) seasonNews() string {
	s := w.SeasonNow()
	var fresh []string
	for _, t := range cropTypes {
		if len(t.Seasons) < allSeasons && t.growsIn(s) {
			fresh = append(fresh, strings.ToLower(t.Name))
		}
	}
	arrived := [...]string{"Chegou a primavera!", "Chegou o verão!", "Chegou o outono!", "Chegou o inverno!"}
	last := len(fresh) - 1
	return fmt.Sprintf("%s No mercado há sementes de %s e %s. Plantas de outra estação param de crescer.",
		arrived[s], strings.Join(fresh[:last], ", "), fresh[last])
}

// gardenRows are the beds of the community garden in each season.
var gardenRows = [4][3]CropKind{
	Spring: {CropCarrot, CropPotato, CropStrawberry},
	Summer: {CropSunflower, CropCorn, CropTomato},
	Autumn: {CropCorn, CropEggplant, CropPumpkin},
	Winter: {CropGarlic, CropWheat, CropKale},
}

// dressGarden plants the community garden for the season. It is scenery:
// nobody harvests it and it isn't saved.
func (w *World) dressGarden() {
	if len(w.gardenTiles) == 0 {
		return
	}
	top := w.gardenTiles[0][1]
	for _, g := range w.gardenTiles {
		row := (g[1] - top) / 2
		kind := gardenRows[w.SeasonNow()][row]
		t := tilemap.CropTile(uint8(kind), row+1, false)
		if w.tmap.GetTile(g[0], g[1]) != t {
			w.tmap.SetTile(g[0], g[1], t)
			w.broadcastTileChange(g[0], g[1], t)
		}
	}
}
