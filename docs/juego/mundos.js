/* Los mundos, en el orden en que llegan. Sus dibujos salen de arte/arma.py: img/<clave>.webp
   aire: lo que flota. luz: cómo tiñe a Benny y de qué color es su orilla. polvo: el que levanta al correr. */
export const MUNDOS = [
  {
    clave: "otono", nombre: { es: "Otoño", en: "Autumn" },
    aire: { tipo: "hojas", colores: ["#e8553c", "#f98d3f", "#ffc65a", "#c23a42"] },
    luz: { tinte: "#ff9a5c", fuerza: .08, orilla: "#ffc88c" }, rayos: "rgba(255,214,140,.07)",
    polvo: ["#ffe2b0", "#dba679", "#b67c62"],
    agua: { y: -66, alto: 26, claro: "#c95a5c", hondo: "#a84863", brillo: "#ffd98c", olas: "#f79a66" },
  },
  {
    clave: "bambu", nombre: { es: "Bambú", en: "Bamboo" },
    aire: { tipo: "luciernagas", colores: ["#f4ff9c", "#c9f56a"] },
    luz: { tinte: "#2c8f9a", fuerza: .13, orilla: "#9be8c0" }, rayos: "rgba(214,255,226,.045)",
    polvo: ["#c8ea9a", "#7fc070", "#4f9560"],
  },
  {
    clave: "nieve", nombre: { es: "Nieve", en: "Snow" },
    aire: { tipo: "nieve", colores: ["#ffffff", "#e4f0fd"] },
    luz: { tinte: "#bcd8ff", fuerza: .06, orilla: "#f2f8ff" }, rayos: "rgba(255,246,226,.06)",
    polvo: ["#ffffff", "#eaf3fc", "#cfe0f4"],
  },
  {
    clave: "ciudad", nombre: { es: "Ciudad", en: "City" },
    aire: { tipo: "lluvia", colores: ["#8fd8ff", "#c9b3ff"] },
    luz: { tinte: "#8a4dff", fuerza: .08, orilla: "#b48cff" },
    polvo: ["#b59be8", "#6f55ad", "#45dfff"],
  },
];
