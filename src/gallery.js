// Public-domain paintings served by Wikimedia Commons. Each has a short note for the discovery card.
const W = f => (w) => {
  const n = f.replace(/ /g, '_')
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${HASH[f]}/${encodeURIComponent(n)}/${w}px-${encodeURIComponent(n)}`
}
const HASH = {
  'Van Gogh - Starry Night - Google Art Project.jpg': 'e/ea',
  'Claude Monet - Water Lilies - 1906, Ryerson.jpg': 'a/aa',
  'Tsunami by hokusai 19th century.jpg': 'a/a5',
  'Caspar David Friedrich - Wanderer above the sea of fog.jpg': 'b/b9',
  'Claude Monet, Impression, soleil levant.jpg': '5/54',
  'Vincent van Gogh - Wheatfield with crows - Google Art Project.jpg': 'b/ba',
  'Caspar David Friedrich - Der Mönch am Meer - Google Art Project.jpg': '2/21',
  'Van Gogh - Terrasse des Cafés an der Place du Forum in Arles am Abend1.jpeg': '0/09',
  'Albert Bierstadt - Among the Sierra Nevada, California - Google Art Project.jpg': '5/5c',
  'Vincent van Gogh - Almond blossom - Google Art Project.jpg': '6/68',
  'Georges Seurat - A Sunday on La Grande Jatte -- 1884 - Google Art Project.jpg': 'b/b7',
  'Claude Monet - Woman with a Parasol - Madame Monet and Her Son - Google Art Project.jpg': '1/1b',
  'Claude Monet - Poppy Field - Google Art Project.jpg': '8/89',
  'Claude Monet - The Magpie - Google Art Project.jpg': '7/78',
  'Vincent van Gogh - Sunflowers - VGM F458.jpg': '9/9d',
  'Vincent van Gogh - Irises - Google Art Project.jpg': '3/33',
  'Vincent van Gogh - De slaapkamer - Google Art Project.jpg': '7/76',
  'Starry Night Over the Rhone.jpg': '9/94',
  'Johannes Vermeer - Het melkmeisje - Google Art Project.jpg': '2/20',
  '1665 Girl with a Pearl Earring.jpg': '0/0f',
  'Red Fuji southern wind clear morning.jpg': '5/57',
  'Sandro Botticelli - La nascita di Venere - Google Art Project - edited.jpg': '0/0b',
  'John William Waterhouse - The Lady of Shalott - Google Art Project.jpg': '1/1e',
  'Pierre-Auguste Renoir - Luncheon of the Boating Party - Google Art Project.jpg': '8/8d',
  'Jean-François Millet - Gleaners - Google Art Project 2.jpg': '1/1f',
  'Turner, J. M. W. - The Fighting Téméraire tugged to her last Berth to be broken.jpg': '9/94',
  'Gustave Caillebotte - Paris Street; Rainy Day - Google Art Project.jpg': '1/17',
  "Mary Cassatt - The Child's Bath - Google Art Project.jpg": '7/72',
  'Van Gogh - Country road in Provence by night.jpg': '1/10',
  'Caspar David Friedrich - Frau vor untergehender Sonne.jpg': '7/7e',
  'Paul Cézanne - Mont Sainte-Victoire - Google Art Project.jpg': 'a/ac',
  'Berthe Morisot - The Cradle - Google Art Project.jpg': 'c/ca',
  'Alfred Sisley - Snow at Louveciennes - Google Art Project.jpg': 'c/cb',
  'Pieter Bruegel the Elder - Hunters in the Snow (Winter) - Google Art Project.jpg': 'd/d8',
  'John Singer Sargent - Carnation, Lily, Lily, Rose - Google Art Project.jpg': 'e/ed',
  'Camille Pissarro - Boulevard Montmartre, Spring - Google Art Project.jpg': 'f/ff',
  'Claude Monet - Haystacks, end of Summer - Google Art Project.jpg': 'f/ff',
}
const THEME = {'The Starry Night': 'night', 'Water Lilies': 'garden', 'The Great Wave off Kanagawa': 'sea', 'Wanderer above the Sea of Fog': 'land', 'Impression, Sunrise': 'sea', 'Wheatfield with Crows': 'land', 'The Monk by the Sea': 'sea', 'Cafe Terrace at Night': 'night', 'Among the Sierra Nevada': 'land', 'Almond Blossom': 'garden', 'A Sunday on La Grande Jatte': 'life', 'Woman with a Parasol': 'life', 'Poppies': 'garden', 'The Magpie': 'land', 'Sunflowers': 'garden', 'Irises': 'garden', 'The Bedroom': 'life', 'Starry Night Over the Rhone': 'night', 'The Milkmaid': 'life', 'Girl with a Pearl Earring': 'life', 'Fine Wind, Clear Morning': 'sea', 'The Birth of Venus': 'sea', 'The Lady of Shalott': 'land', 'Luncheon of the Boating Party': 'life', 'The Gleaners': 'land', 'The Fighting Temeraire': 'sea', 'Paris Street; Rainy Day': 'life', "The Child's Bath": 'life'}
Object.assign(THEME, { 'Country Road in Provence by Night': 'night', 'Woman before the Setting Sun': 'land', 'Mont Sainte-Victoire': 'land', 'The Cradle': 'life', 'Snow at Louveciennes': 'land', 'Hunters in the Snow': 'land', 'Carnation, Lily, Lily, Rose': 'garden', 'Boulevard Montmartre, Spring': 'life', 'Haystacks, End of Summer': 'land' })
export const THEMES = { sea: 'Sea and sky', garden: 'Gardens and blossom', night: 'Night', land: 'Landscapes', life: 'People and life' }
export const PAINTINGS = [
  ['Van Gogh - Starry Night - Google Art Project.jpg', 'The Starry Night', 'Vincent van Gogh', '1889', 'Painted from memory, by day, of the view from his window at Saint-Remy.'],
  ['Claude Monet - Water Lilies - 1906, Ryerson.jpg', 'Water Lilies', 'Claude Monet', '1906', 'One of some 250 canvases of the pond he built in his own garden.'],
  ['Tsunami by hokusai 19th century.jpg', 'The Great Wave off Kanagawa', 'Katsushika Hokusai', 'c. 1831', 'A woodblock print. Look for Mount Fuji, small and calm beneath the wave.'],
  ['Caspar David Friedrich - Wanderer above the sea of fog.jpg', 'Wanderer above the Sea of Fog', 'Caspar David Friedrich', 'c. 1818', 'We stand where he stands, looking out at what has not yet cleared.'],
  ['Claude Monet, Impression, soleil levant.jpg', 'Impression, Sunrise', 'Claude Monet', '1872', 'The harbour of Le Havre. A critic mocked its title, and a movement took the name.'],
  ['Vincent van Gogh - Wheatfield with crows - Google Art Project.jpg', 'Wheatfield with Crows', 'Vincent van Gogh', '1890', 'Three paths lead into the field. None of them seems to end.'],
  ['Caspar David Friedrich - Der Mönch am Meer - Google Art Project.jpg', 'The Monk by the Sea', 'Caspar David Friedrich', 'c. 1810', 'Almost all sky. X-rays show he painted over the ships he first included.'],
  ['Van Gogh - Terrasse des Cafés an der Place du Forum in Arles am Abend1.jpeg', 'Cafe Terrace at Night', 'Vincent van Gogh', '1888', 'His first starry sky, painted on the spot, with no black at all.'],
  ['Albert Bierstadt - Among the Sierra Nevada, California - Google Art Project.jpg', 'Among the Sierra Nevada', 'Albert Bierstadt', '1868', 'Painted in his studio in Rome from sketches made years before.'],
  ['Vincent van Gogh - Almond blossom - Google Art Project.jpg', 'Almond Blossom', 'Vincent van Gogh', '1890', 'A gift for his newborn nephew: blossom against a spring sky.'],
  ['Georges Seurat - A Sunday on La Grande Jatte -- 1884 - Google Art Project.jpg', 'A Sunday on La Grande Jatte', 'Georges Seurat', '1884', 'Two years of work, in tiny dots of pure colour that mix in your eye.'],
  ['Claude Monet - Woman with a Parasol - Madame Monet and Her Son - Google Art Project.jpg', 'Woman with a Parasol', 'Claude Monet', '1875', 'Camille and their son Jean, caught in a breezy summer moment.'],
  ['Claude Monet - Poppy Field - Google Art Project.jpg', 'Poppies', 'Claude Monet', '1873', 'Two pairs of figures, mother and child, wander down through the red.'],
  ['Claude Monet - The Magpie - Google Art Project.jpg', 'The Magpie', 'Claude Monet', '1869', 'A single black bird on a gate, and snow full of blue and violet light.'],
  ['Vincent van Gogh - Sunflowers - VGM F458.jpg', 'Sunflowers', 'Vincent van Gogh', '1889', 'Painted to welcome his friend Gauguin to the Yellow House.'],
  ['Vincent van Gogh - Irises - Google Art Project.jpg', 'Irises', 'Vincent van Gogh', '1889', 'Made in the asylum garden in his first week there. He called painting his lightning conductor.'],
  ['Vincent van Gogh - De slaapkamer - Google Art Project.jpg', 'The Bedroom', 'Vincent van Gogh', '1888', 'He wanted the room to suggest rest, sleep, and complete calm.'],
  ['Starry Night Over the Rhone.jpg', 'Starry Night Over the Rhone', 'Vincent van Gogh', '1888', 'Gaslight on the water, and a couple walking along the river bank.'],
  ['Johannes Vermeer - Het melkmeisje - Google Art Project.jpg', 'The Milkmaid', 'Johannes Vermeer', 'c. 1658', 'A quiet kitchen, a steady pour, and light from the left window.'],
  ['1665 Girl with a Pearl Earring.jpg', 'Girl with a Pearl Earring', 'Johannes Vermeer', 'c. 1665', 'No one knows who she is. That mystery is half of her pull.'],
  ['Red Fuji southern wind clear morning.jpg', 'Fine Wind, Clear Morning', 'Katsushika Hokusai', 'c. 1831', 'Known as Red Fuji: the mountain at dawn in late summer.'],
  ['Sandro Botticelli - La nascita di Venere - Google Art Project - edited.jpg', 'The Birth of Venus', 'Sandro Botticelli', 'c. 1485', 'The winds blow her ashore on a scallop shell, with roses falling.'],
  ['John William Waterhouse - The Lady of Shalott - Google Art Project.jpg', 'The Lady of Shalott', 'John William Waterhouse', '1888', "From Tennyson's poem: she leaves her tower and drifts downstream."],
  ['Pierre-Auguste Renoir - Luncheon of the Boating Party - Google Art Project.jpg', 'Luncheon of the Boating Party', 'Pierre-Auguste Renoir', '1881', 'Friends on a balcony over the Seine. Many of them are real people he knew.'],
  ['Jean-François Millet - Gleaners - Google Art Project 2.jpg', 'The Gleaners', 'Jean-Francois Millet', '1857', 'Three women gathering what the harvest left behind, painted with dignity.'],
  ['Turner, J. M. W. - The Fighting Téméraire tugged to her last Berth to be broken.jpg', 'The Fighting Temeraire', 'J. M. W. Turner', '1839', 'An old warship towed to her last berth beneath a blazing sunset.'],
  ['Gustave Caillebotte - Paris Street; Rainy Day - Google Art Project.jpg', 'Paris Street; Rainy Day', 'Gustave Caillebotte', '1877', 'The new Paris in the rain, with umbrellas and wet stones.'],
  ["Mary Cassatt - The Child's Bath - Google Art Project.jpg", "The Child's Bath", 'Mary Cassatt', '1893', 'A tender everyday moment, seen from above like a Japanese print.'],
  ['Van Gogh - Country road in Provence by night.jpg', 'Country Road in Provence by Night', 'Vincent van Gogh', '1890', 'A cypress, a crescent moon, and two travellers walking home late.'],
  ['Caspar David Friedrich - Frau vor untergehender Sonne.jpg', 'Woman before the Setting Sun', 'Caspar David Friedrich', 'c. 1818', 'She opens her arms to the light, and we stand just behind her.'],
  ['Paul Cézanne - Mont Sainte-Victoire - Google Art Project.jpg', 'Mont Sainte-Victoire', 'Paul Cezanne', 'c. 1887', 'The mountain near his home, which he painted more than sixty times.'],
  ['Berthe Morisot - The Cradle - Google Art Project.jpg', 'The Cradle', 'Berthe Morisot', '1872', 'Her sister Edma watching over her sleeping daughter through a veil.'],
  ['Alfred Sisley - Snow at Louveciennes - Google Art Project.jpg', 'Snow at Louveciennes', 'Alfred Sisley', '1878', 'A hushed village lane, and one figure walking away into the white.'],
  ['Pieter Bruegel the Elder - Hunters in the Snow (Winter) - Google Art Project.jpg', 'Hunters in the Snow', 'Pieter Bruegel the Elder', '1565', 'Tired hunters come home while skaters play on the frozen ponds below.'],
  ['John Singer Sargent - Carnation, Lily, Lily, Rose - Google Art Project.jpg', 'Carnation, Lily, Lily, Rose', 'John Singer Sargent', '1885', 'Painted only in the few minutes of dusk light each evening, over two summers.'],
  ['Camille Pissarro - Boulevard Montmartre, Spring - Google Art Project.jpg', 'Boulevard Montmartre, Spring', 'Camille Pissarro', '1897', 'Paris seen from a hotel window, the trees just coming into leaf.'],
  ['Claude Monet - Haystacks, end of Summer - Google Art Project.jpg', 'Haystacks, End of Summer', 'Claude Monet', '1891', 'Part of a series where the subject is really the changing light.'],
].map(([file, title, artist, year, note], i) => ({ id: i, file, title, artist, year, note, theme: THEME[title] || 'land', src: w => W(file)(w) }))

// Personal preferences, kept on this device.
const PREF_KEY = 'orbit:prefs'
let prefs = (() => { try { return { themes: [], minutes: 3, name: '', intention: '', intentionDay: '', ...JSON.parse(localStorage.getItem(PREF_KEY)) } } catch { return { themes: [], minutes: 3 } } })()
export const getPrefs = () => prefs
export const setPrefs = patch => { prefs = { ...prefs, ...patch }; localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); subs.forEach(f => f()); restart() }
const pool = () => { const p = PAINTINGS.filter(x => !prefs.themes.length || prefs.themes.includes(x.theme)); return p.length ? p : PAINTINGS }

// One rotation for the whole app: the page backdrop, Today and Pomodoro show the same painting.
let idx = pool()[Math.floor(Math.random() * pool().length)].id
const subs = new Set()
export const artNow = () => idx
export const nextArt = () => { const p = pool(), at = p.findIndex(x => x.id === idx); idx = p[(at + 1) % p.length].id; subs.forEach(f => f()) }
export const subscribeArt = f => (subs.add(f), () => subs.delete(f))
let timer
const restart = () => { clearInterval(timer); if (typeof window !== 'undefined') timer = setInterval(nextArt, (prefs.minutes || 3) * 60000) }
restart()
