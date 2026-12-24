package game

import (
	"strings"
	"time"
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
}

const allSeasons = 4

// cropTypes is indexed by CropKind.
var cropTypes = []CropType{
	CropWheat:      {ItemWheatSeed, ItemWheat, "Trigo", []Season{Spring, Summer, Autumn, Winter}, 10 * time.Minute, 0, 3},
	CropCarrot:     {ItemCarrotSeed, ItemCarrot, "Cenoura", []Season{Spring, Autumn}, 15 * time.Minute, 0, 2},
	CropPotato:     {ItemPotatoSeed, ItemPotato, "Batata", []Season{Spring}, 20 * time.Minute, 0, 3},
	CropStrawberry: {ItemStrawberrySeed, ItemStrawberry, "Morango", []Season{Spring}, 40 * time.Minute, 20 * time.Minute, 3},
	CropTomato:     {ItemTomatoSeed, ItemTomato, "Tomate", []Season{Summer}, 30 * time.Minute, 20 * time.Minute, 3},
	CropCorn:       {ItemCornSeed, ItemCorn, "Milho", []Season{Summer, Autumn}, 40 * time.Minute, 20 * time.Minute, 2},
	CropMelon:      {ItemMelonSeed, ItemMelon, "Melancia", []Season{Summer}, 60 * time.Minute, 0, 1},
	CropPumpkin:    {ItemPumpkinSeed, ItemPumpkin, "Abóbora", []Season{Autumn}, 60 * time.Minute, 0, 1},
	CropEggplant:   {ItemEggplantSeed, ItemEggplant, "Berinjela", []Season{Autumn}, 30 * time.Minute, 20 * time.Minute, 2},
	CropSunflower:  {ItemSunflowerSeed, ItemSunflower, "Girassol", []Season{Summer, Autumn}, 25 * time.Minute, 0, 1},
	CropKale:       {ItemKaleSeed, ItemKale, "Couve", []Season{Winter}, 20 * time.Minute, 0, 3},
	CropGarlic:     {ItemGarlicSeed, ItemGarlic, "Alho", []Season{Winter}, 30 * time.Minute, 0, 2},
}

// CropTypes returns every plant, by kind. Read-only.
func CropTypes() []CropType { return cropTypes }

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
