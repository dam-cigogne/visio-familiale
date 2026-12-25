/* Les ambiances : chaque famille apparaît à une fenêtre de la même maison, qui s'éclaire quand elle parle. */
export const AMBIANCES = [["saison", "Selon la saison"], ["maison", "La maison"], ["noel", "Noël"], ["ete", "Été"], ["automne", "Automne"], ["fete", "Fête"], ["sobre", "Sobre"]];
export const ambiance = (k, d = new Date()) => { // Noël du 1er décembre au 6 janvier, été de juin à août, automne de mi-septembre à novembre
  if (k && k !== "saison" && AMBIANCES.some((a) => a[0] === k)) return k; const j = (d.getMonth() + 1) * 100 + d.getDate();
  return j >= 1201 || j <= 106 ? "noel" : j >= 601 && j <= 831 ? "ete" : j >= 915 ? "automne" : "maison";
};
