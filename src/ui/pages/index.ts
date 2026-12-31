import type {Department} from '../context.ts';
import {dish} from './dish.ts';
import {life} from './life.ts';
import {viruses} from './viruses.ts';
import {specimenShelf} from './specimens.ts';
import {settings} from './settings.ts';

/** Add a department or page here and the rail, submenu and panel pick it up. */
export const departments: Department[] = [dish, life, viruses, specimenShelf, settings];
