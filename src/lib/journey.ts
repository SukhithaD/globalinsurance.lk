import type { ServiceId } from '@/lib/services';

/** Where each service stands on the road picture, in percent of it: its box, and where its name is written. */
export interface Stop { x: number; y: number; w: number; h: number; name: { x: number; y: number; w: number } }
const at = (l: number, t: number, r: number, b: number, name: Stop['name']): Stop => ({ x: l / 11, y: t / 19.56, w: (r - l) / 11, h: (b - t) / 19.56, name });
export const stops: Record<ServiceId, Stop> = {
  motor: at(130, 205, 555, 465, { x: 73, y: 10, w: 24 }),
  property: at(505, 395, 1055, 770, { x: 4, y: 22.7, w: 21 }),
  engineering: at(62, 535, 665, 1025, { x: 76, y: 40.4, w: 22 }),
  personal: at(530, 985, 1058, 1290, { x: 4, y: 52.4, w: 24 }),
  group: at(35, 1145, 582, 1620, { x: 76, y: 68, w: 22 }),
  liability: at(585, 1480, 1068, 1865, { x: 4, y: 94.6, w: 50 }),
};
/** The middle of the road, in the picture's own units (1100 by 1956). */
export const route = [[560, 22], [527, 52], [600, 122], [700, 195], [740, 262], [700, 325], [590, 385], [470, 448], [385, 510], [362, 556], [385, 610], [470, 660], [600, 715], [715, 775], [750, 832], [715, 890], [600, 942], [470, 1010], [395, 1070], [383, 1125], [425, 1165], [510, 1232], [610, 1295], [705, 1332], [752, 1385], [748, 1440], [690, 1510], [585, 1580], [560, 1650]];

/** The picture of each place alone, cut out by tools/journey/cutouts.py: left, top, right and bottom on the road picture. */
export const cutouts: Record<ServiceId, [number, number, number, number]> = {
  motor: [110, 185, 575, 485], property: [485, 375, 1085, 790], engineering: [42, 515, 685, 1045],
  personal: [510, 965, 1078, 1310], group: [15, 1125, 602, 1640], liability: [545, 1455, 1100, 1890],
};
