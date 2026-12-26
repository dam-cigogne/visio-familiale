import { $, poste } from "./commun.js";
$("#fc").addEventListener("submit", async (e) => {
  e.preventDefault(); const code = $("#c").value.replace(/\D/g, ""), R = $("#r"); if (code.length !== 6) { R.textContent = "Il faut 6 chiffres."; return; } R.textContent = "Vérification…";
  try { const r = await poste("/api/code", { code }); if (r.cle) { location.replace("/f/" + r.cle); return; } R.textContent = r.erreur === "trop" ? "Trop d’essais. Attends 10 minutes." : "Code inconnu ou trop vieux. Demande un nouveau code à Damien."; } catch { R.textContent = "Pas de connexion. Réessaie."; }
});
