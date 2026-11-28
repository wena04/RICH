import { PRIMARY_GREEN_DARK } from '@/constants/Colors';

/**
 * Chart colours. The month columns are one series in the brand green; checked with the dataviz
 * palette validator against the #FFFFFF card: #2C9B7A clears 3:1. Categories (the 构成 donut and the
 * ranked lists' meters) take their own colours from src/domain/categoryColors.ts; several are below
 * 3:1, so every slice and meter also prints its name and share as text.
 */
export const CHART_SERIES = PRIMARY_GREEN_DARK;
/** De-emphasised columns (months other than the selected one). */
export const CHART_GRAY = '#DEDEDE';
/** A de-emphasised column under the pointer or finger. */
export const CHART_GRAY_ACTIVE = '#B8B8B8';
export const CHART_BASELINE = '#D8D8D8';
export const CHART_TRACK = '#F2F2F2';

/** The donut slice that collects the smaller categories. */
export const CHART_REST = '#D4D4D4';
