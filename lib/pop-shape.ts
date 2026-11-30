/**
 * The three pop shapes (#54, #55), small to large: the round cake pop, the disc and the cakesicle. A pop's shape also sets its size;
 * every pop has exactly one, and takes one slot whatever its shape. Fill and Mix use the cake pop until the visitor picks another.
 */
export const popShapes = ['cakepop', 'disc', 'cakesicle'] as const;
export type PopShape = (typeof popShapes)[number];
