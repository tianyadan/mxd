/** Shared key for the lobby, preparation, in-battle sprite and player sheet. */
export function petArt(p: { pet?: string; petClothes?: string }): string {
  return 'pet/' + p.pet + (p.petClothes ? '-' + p.petClothes : '');
}
