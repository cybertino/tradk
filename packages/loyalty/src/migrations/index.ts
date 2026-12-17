import { defineMigrations } from '@tradk/db';
import m20261217120000_add_points from './20261217120000_add_points.js';

export default defineMigrations(import.meta.url, [m20261217120000_add_points]);
