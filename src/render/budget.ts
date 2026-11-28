/**
 * Surveille la durée des images pendant le jeu. Si l'appareil peine durablement (moyenne au-delà
 * de ~22 ms, soit moins de 45 images/s, pendant plusieurs secondes), on passe en qualité « éco » :
 * résolution plafonnée plus bas (DPR 1,25), moitié moins de particules, pas d'effets d'ambiance.
 * Le passage est définitif pour la partie : pas d'oscillation entre deux qualités.
 */
export class FrameBudget {
  private avg = 1000 / 60;
  private slow = 0;
  degraded = false;

  constructor(
    private readonly limitMs = 22,
    /** Images consécutives au-dessus de la limite avant de dégrader (≈ 3 s à 45 images/s). */
    private readonly patience = 140,
  ) {}

  /** À appeler à chaque image de jeu ; renvoie true à l'image où il faut passer en éco. */
  sample(dtMs: number): boolean {
    if (this.degraded) return false;
    // Une image anormalement longue (onglet repris, ramasse-miettes isolé) ne compte pas.
    if (dtMs > 250) return false;
    this.avg += (dtMs - this.avg) * 0.05;
    this.slow = this.avg > this.limitMs ? this.slow + 1 : 0;
    if (this.slow < this.patience) return false;
    this.degraded = true;
    return true;
  }
}
