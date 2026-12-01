import {type TimeseriesList} from "../lists.js";
import {ElementUtils} from "../util.js";
import {listSelector} from "./list-selector.js";
import {Selector} from "./selector.js";

const DEFAULT_RANGES: Record<string, (list: TimeseriesList, dates: {lower: Date, upper: Date}, exclusive: boolean) => [number, number][]> = {
	"Over All Time": function(list: TimeseriesList, dates: {lower: Date, upper: Date}, exclusive: boolean = true): [number, number][] {
		dates; // Unused
		exclusive; // Unused
		return [[0, list.entries.length - 1]];
	},
	"Before Start Date": function(list: TimeseriesList, dates: {lower: Date, upper: Date}, exclusive: boolean = true): [number, number][] {
		const maxIndex = maxEntryBeforeDateIndex(list, dates.lower, exclusive);
		if (maxIndex === null) return [];
		return [[maxIndex, list.entries.length - 1]];
	},
	"After Start Date": function(list: TimeseriesList, dates: {lower: Date, upper: Date}, exclusive: boolean = true): [number, number][] {
		const minIndex = minEntryAfterDateIndex(list, dates.lower, exclusive);
		if (minIndex === null) return [];
		return [[0, minIndex]];
	},
	"Before End Date": function(list: TimeseriesList, dates: {lower: Date, upper: Date}, exclusive: boolean = true): [number, number][] {
		const maxIndex = maxEntryBeforeDateIndex(list, dates.upper, exclusive);
		if (maxIndex === null) return [];
		return [[maxIndex, list.entries.length - 1]];
	},
	"After End Date": function(list: TimeseriesList, dates: {lower: Date, upper: Date}, exclusive: boolean = true): [number, number][] {
		const minIndex = minEntryAfterDateIndex(list, dates.upper, exclusive);
		if (minIndex === null) return [];
		return [[0, minIndex]];
	},
	"Between Dates": function(list: TimeseriesList, dates: {lower: Date, upper: Date}, exclusive: boolean = true): [number, number][] {
		const minIndex = minEntryAfterDateIndex(list, dates.lower, exclusive);
		const maxIndex = maxEntryBeforeDateIndex(list, dates.upper, exclusive);
		if (minIndex === null || maxIndex === null || minIndex < maxIndex) return [];
		return [[maxIndex, minIndex]];
	},
	"Not Between Dates": function(list: TimeseriesList, dates: {lower: Date, upper: Date}, exclusive: boolean = true): [number, number][] {
		const output: [number, number][] = [];
		const afterMinIndex = minEntryAfterDateIndex(list, dates.upper, exclusive);
		const beforeMaxIndex = maxEntryBeforeDateIndex(list, dates.lower, exclusive);
		// If both afterMin and beforeMax are valid date indices, but end is before start, abort
		if (beforeMaxIndex !== null && afterMinIndex != null && beforeMaxIndex < afterMinIndex) return [];
		/* Otherwise it's possible for one index to be valid, but for the other not to be, so we test and
		   add each attempted index range independently. */
		if (afterMinIndex !== null) output.push([0, afterMinIndex]);
		if (beforeMaxIndex !== null) output.push([beforeMaxIndex, list.entries.length - 1]);
		// Return the result.
		return output;
	}
};

function maxEntryBeforeDateIndex(
	list: TimeseriesList,
	date: Date,
	exclusive: boolean = false
) : number | null {
	/* Find the maximum entry ( = minimum i, since the list is in descending order) such that
	   date >= list.entries[i] if inclusive, or date > list.entries[i] if exclusive.
	   = Either date >(=?) list.entries[0], or for i > 1, find i such that
	   list.entries[i - 1] > date >(=?) list.entries[i].*/
	let latestIndex = 0, earliestIndex = list.entries.length - 1;
	let found = false;
	// While there's still a range of indices to check:
	while (latestIndex <= earliestIndex) {
		// Get (approximate) middle index
		const middleIndex = Math.floor((latestIndex + earliestIndex)/2);
		// If not (date >= list.entries[i]), we can discard entries 0-i
		if (
			exclusive ? date <= list.entries[middleIndex].timestamp
			: date < list.entries[middleIndex].timestamp
		) {
			latestIndex = middleIndex + 1;
			continue;
		}
		// If not (list.entries[i - 1] > date), we can discard entries i-end
		if (middleIndex > 0 && list.entries[middleIndex - 1].timestamp <= date) {
			earliestIndex = middleIndex - 1;
			continue;
		}
		// Otherwise list.entries[i - 1] > date >= list.entries[i] as desired
		latestIndex = middleIndex;
		found = true;
		break;
	}
	if (!found) return null;

	return latestIndex;
}

function minEntryAfterDateIndex(
	list: TimeseriesList,
	date: Date,
	exclusive: boolean = false
) : number | null {
	/* Find the minimum entry ( = maximum i, since the list is in descending order) such that
	   date <= list.entries[i] if inclusive, or date < list.entries[i] if exclusive.
	   = Either date <(=?) list.entries[length-1], or for i < length-1, find i such that
	   list.entries[i + 1] < date <(=?) list.entries[i].*/
	let latestIndex = 0, earliestIndex = list.entries.length - 1;
	let found = false;
	// While there's still a range of indices to check:
	while (latestIndex <= earliestIndex) {
		// Get (approximate) middle index
		const middleIndex = Math.ceil((latestIndex + earliestIndex)/2);
		// If not (date <= list.entries[i]), we can discard entries i-end
		if (
			exclusive ? date >= list.entries[middleIndex].timestamp
			: date > list.entries[middleIndex].timestamp
		) {
			earliestIndex = middleIndex - 1;
			continue;
		}
		// If not (list.entries[i + 1] < date), we can discard entries 0-i
		if (middleIndex < list.entries.length - 1 && list.entries[middleIndex + 1].timestamp >= date) {
			latestIndex = middleIndex + 1;
			continue;
		}
		// Otherwise list.entries[i + 1] < date <= list.entries[i] as desired
		earliestIndex = middleIndex;
		found = true;
		break;
	}
	if (!found) return null;

	return earliestIndex;
}

class ModeRangeSelector {
	readonly rangeSelector: Selector<
		(list: TimeseriesList, dates: {lower: Date, upper: Date}, exclusive: boolean) => [number, number][],
		HTMLSelectElement
	>;

	constructor(rangesElementID: string) {
		this.rangeSelector = new Selector(rangesElementID, DEFAULT_RANGES);

		if (this.rangeSelector.contains("Over All Time")) {
			this.rangeSelector.element.value = "Over All Time";
		}
		ElementUtils.hideElement(this.rangeSelector.element);

		// Custom event notifier when new range is selected
		this.rangeSelector.element.addEventListener("input",
			() => this.rangeSelector.element.dispatchEvent(new CustomEvent("mode-range-change", {
				bubbles: true
			}))
		);

		// Update buttons' responsivities depending on list selection
		window.addEventListener("list-change", () => this.updateVisibility());
	}

	updateVisibility(): void {
		const listSelection = listSelector.listSelector.selection;
		if (!listSelection.value || !listSelection.value.length) {
			ElementUtils.hideElement(this.rangeSelector.element);
		} else {
			ElementUtils.showElement(this.rangeSelector.element);
		}
	}

	evaluate(list: TimeseriesList, dates: {lower: Date, upper: Date}, exclusive: boolean = false): [number, number][] {
		const currentFunction = this.rangeSelector.selection.value;
		if (currentFunction == null || exclusive == null) return [];
		return currentFunction(list, dates, exclusive);
	}
}

export const modeRange = new ModeRangeSelector(
	"#mode-form-range"
);