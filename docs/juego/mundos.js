/* Los mundos, en el orden en que llegan. Sus imágenes salen de arte/arma.py: img/<clave>-<capa>.webp */
export const MUNDOS = [
  {
    clave: "parque", nombre: { es: "Parque", en: "Park" },
    cielo: ["#4a9dfb", "#8cc6ff", "#e9f5ff"], tierra: "#48a878",
    astro: { x: .6, y: .31, radio: .42, color: "#fffbe6", halo: "255,248,214" },
    aire: { color: ["#ffc4d3", "#ffe3a3", "#ffffff"], cae: .7, radio: .055 },
  },
  {
    clave: "playa", nombre: { es: "Playa", en: "Beach" },
    cielo: ["#6a66d1", "#c58fc9", "#ffd9c6"], tierra: "#f3dcc8", nube: ["#ffb9c4", .34],
    astro: { x: .62, y: .6, radio: .85, color: "#fff0c4", halo: "255,214,170" },
    aire: { color: ["#fff4d6"], cae: -.12, radio: .035 },
  },
  {
    clave: "nieve", nombre: { es: "Nieve", en: "Snow" },
    cielo: ["#5f98ee", "#a9c9fb", "#f8f2ff"], tierra: "#e8eefb",
    astro: { x: .44, y: .31, radio: .4, color: "#fffdf2", halo: "255,250,232" },
    aire: { color: ["#ffffff"], cae: 1.15, radio: .05 },
  },
  {
    clave: "ciudad", nombre: { es: "Ciudad", en: "City" }, noche: true,
    cielo: ["#060b1a", "#101f42", "#2c4a86"], tierra: "#122340", nube: ["#24386a", .86],
    astro: { x: .62, y: .3, radio: .48, color: "#eaf2ff", halo: "122,170,255" },
    aire: { color: ["#62cdea", "#ffd98a"], cae: -.2, radio: .035 },
  },
];
