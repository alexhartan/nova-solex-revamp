import { smoothstep } from './math';

const CLEAR_BELOW = 110;
const CLEAR_ABOVE = 40;

export const clearing = (restingTop: number, top: number) => smoothstep(Math.min(CLEAR_ABOVE, restingTop - 1), Math.min(CLEAR_BELOW, restingTop), top);
