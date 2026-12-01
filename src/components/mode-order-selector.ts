import {type Entry, type TimeseriesList} from "../lists.js";
import {ElementUtils} from "../util.js";
import {listSelector} from "./list-selector.js";
import {Selector} from "./selector.js";

const DEFAULT_ORDERS: Record<string, (list: TimeseriesList, indices: [number, number][], metadata: boolean) => Record<string, Entry[]> | Entry[]> = {
	"Find First Entry": function(list: TimeseriesList, indices: [number, number][], metadata: boolean = true): Record<string, Entry[]> | Entry[] {
		return (metadata ? getMetadata : getEntries)(list, indices,
			(entries) => !entries.length ?
				[] :
				[entries[entries.length - 1]]
		);
	},
	"Find Last Entry": function(list: TimeseriesList, indices: [number, number][], metadata: boolean = true): Record<string, Entry[]> | Entry[] {
		return (metadata ? getMetadata : getEntries)(list, indices,
			(entries) => !entries.length ?
				[] :
				[entries[0]]
		);
	},
	"Find Median Entries": function(list: TimeseriesList, indices: [number, number][], metadata: boolean = true): Record<string, Entry[]> | Entry[] {
		return (metadata ? getMetadata : getEntries)(list, indices,
			(entries) => {
				if (!entries.length) return [];
				const oddNumberOfEntries = entries.length & 1;
				const median = Math.floor((entries.length - 1)/2.);
				return oddNumberOfEntries ?
					[entries[median]] :
					[entries[median], entries[median+1]];
			}
		);
	},
	"Find Random Entry": function(list: TimeseriesList, indices: [number, number][], metadata: boolean = true): Record<string, Entry[]> | Entry[] {
		return (metadata ? getMetadata : getEntries)(list, indices,
			(entries) => !entries.length ?
				[] :
				[entries[Math.floor(Math.random()*entries.length)]]
		);
	},
	"Find All Entries": function(list: TimeseriesList, indices: [number, number][], metadata: boolean = true): Record<string, Entry[]> | Entry[] {
		return (metadata ? getMetadata : getEntries)(list, indices,
			(entries) => entries
		);
	}
};

function getMetadata(list: TimeseriesList, indices: [number, number][], predicate: (x: Entry[]) => Entry[]): Record<string, Entry[]> {
	// For backwards-compatibility reasons, we place the defaultLabel entries first in the order of keys.
	const defaultLabelEntry: Record<string, Entry[]> = {};
	defaultLabelEntry[list.defaultLabel] = predicate(indices.flatMap(
		(indexPair) => list.entries.slice(indexPair[0], indexPair[1]+1).filter(
			(entry) => !Object.keys(entry).filter(
				(key) => list.metadata.includes(key) && entry[key]
			).length
		)
	));
	/* Then combine that with the entries for each of the metadata.
	   Admittedly from Google's search result AI Overview.*/
	return {
		...defaultLabelEntry,
		...Object.fromEntries(
			list.metadata.map(
				(datum) => [datum, predicate(indices.flatMap(
					(indexPair) => list.entries.slice(indexPair[0], indexPair[1]+1).filter(
						(entry) => datum in entry && entry[datum]
					)
				))]
			)
		)
	}
}

function getEntries(list: TimeseriesList, indices: [number, number][], predicate: (x: Entry[]) => Entry[]): Entry[] {
	return predicate(indices.flatMap(
		(indexPair) => list.entries.slice(indexPair[0], indexPair[1]+1)
	));
}

class ModeOrderSelector {
	readonly orderSelector: Selector<
		(list: TimeseriesList, indices: [number, number][], metadata: boolean) => Record<string, Entry[]> | Entry[],
		HTMLSelectElement
	>;
	readonly typeSelector: HTMLInputElement;

	constructor(ordersElementID: string, typeElementID: string) {
		this.orderSelector = new Selector(ordersElementID, DEFAULT_ORDERS);
		this.typeSelector = ElementUtils.getElementOrThrow<HTMLInputElement>(typeElementID);

		if (this.orderSelector.contains("Find Last Entry")) {
			this.orderSelector.element.value = "Find Last Entry";
		}
		ElementUtils.hideElement(this.orderSelector.element);
		this.typeSelector.checked = true;
		ElementUtils.hideElement(this.typeSelector);

		// Update buttons' responsivities depending on list selection
		window.addEventListener("list-change", () => this.#updateVisibility());
	}

	#updateVisibility(): void {
		const listSelection = listSelector.listSelector.selection.value;
		if (!listSelection || !listSelection.length) {
			ElementUtils.hideElement(this.typeSelector);
			ElementUtils.hideElement(this.orderSelector.element);
		} else {
			ElementUtils.showElement(this.typeSelector);
			ElementUtils.showElement(this.orderSelector.element);
		}
	}

	evaluate(list: TimeseriesList, indices: [number, number][]): Record<string, Entry[]> | Entry[] {
		const currentFunction = this.orderSelector.selection.value;
		const type = this.typeSelector.checked;
		if (currentFunction == null || type == null) return [];
		return currentFunction(list, indices, type);
	}
}

export const modeOrder = new ModeOrderSelector(
	"#mode-form-order",
	"#mode-form-split-by-metadata"
);