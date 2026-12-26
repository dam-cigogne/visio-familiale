/* La recherche des personnes tourne ici, à part : l'affichage et les boutons ne se figent jamais pendant ce temps. */
let ia = null;
onmessage = async ({ data: { n, image } }) => {
  try { if (!ia) { ia = await import("/ia/moteur.js"); await ia.charge("/ia/personnes.json"); } postMessage({ n, r: image ? await ia.cherche(image) : [] }); } catch (e) { postMessage({ n, e: String(e?.message || e).slice(0, 200) }); }
};
