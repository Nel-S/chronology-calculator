import {ElementUtils} from "../util.js";
import {DatetimeWithMemory} from "./datetime-with-memory.js";
import {listSelector} from "./list-selector.js";
import {modeRange} from "./mode-range-selector.js";

class DatetimeWithMemoryPair {
	readonly startDatetime: DatetimeWithMemory;
	readonly endDatetime: DatetimeWithMemory;
	readonly exclusiveDatetimes: HTMLInputElement;

	constructor(
		startDatetimeID: string, startUTCOffsetID: string,
		endDatetimeID: string, endUTCOffsetID: string,
		exclusiveDatetimesID: string
	) {
		this.startDatetime = new DatetimeWithMemory(startDatetimeID, startUTCOffsetID);
		this.endDatetime = new DatetimeWithMemory(endDatetimeID, endUTCOffsetID);
		this.exclusiveDatetimes = ElementUtils.getElementOrThrow<HTMLInputElement>(exclusiveDatetimesID);
		
		this.startDatetime.hide();
		this.endDatetime.hide();
		this.exclusiveDatetimes.checked = false;
		ElementUtils.hideElement(this.exclusiveDatetimes);

		// Event listeners for datememories
		window.addEventListener("list-change", () => {this.#updateVisibility(); this.#updateResolution()});
		window.addEventListener("list-resolution", () => this.#updateResolution());
		window.addEventListener("mode-range-change", () => this.#updateVisibility());
	}

	#updateVisibility(): void {
		const listSelection = listSelector.listSelector.selection;
		const rangeSelection = modeRange.rangeSelector.selection.label;
		if (!listSelection.value || !listSelection.value.length || rangeSelection == "Over All Time") {
			this.startDatetime.hide();
			this.endDatetime.hide();
			ElementUtils.hideElement(this.exclusiveDatetimes);
			return;
		}
		ElementUtils.showElement(this.exclusiveDatetimes);
		if (rangeSelection) {
			if (rangeSelection.endsWith("Start Date")) {
				this.startDatetime.show();
				this.endDatetime.hide();
			} else if (rangeSelection.endsWith("End Date")) {
				this.startDatetime.hide();
				this.endDatetime.show();
				return;
			} else {
				this.startDatetime.show();
				this.endDatetime.show();
			}
		}
	}

	#updateResolution(): void {
		const listSelection = listSelector.listSelector.selection.label;
		if (listSelection && listSelection in listSelector.listCache) {
			if (listSelector.listCache[listSelection].highResolution) {
				this.startDatetime.toHighResolution();
				this.endDatetime.toHighResolution();
			} else {
				this.startDatetime.toLowResolution();
				this.endDatetime.toLowResolution();
			}
		}
	}

	query(): [{lower: Date, upper: Date}, boolean] | null {
		const rangeSelection = modeRange.rangeSelector.selection.label ?? "";
		const startSamplingMode = this.exclusiveDatetimes.checked === (
			["Before Start Date", "Not Between Dates"].includes(rangeSelection)
		) ? "start" : "end";
		const endSamplingMode = this.exclusiveDatetimes.checked === (
			["Before End Date", "Between Dates"].includes(rangeSelection)
		) ? "start" : "end";

		const startDate = this.startDatetime.read(startSamplingMode);
		if (!startDate) return null;
		const endDate = this.endDatetime.read(endSamplingMode);
		if (!endDate) return null;

		return [{lower: startDate, upper: endDate}, this.exclusiveDatetimes.checked];
	}
}

export const datetimes = new DatetimeWithMemoryPair(
	"#datetime-start-form", "#utc-offset-start-form",
	"#datetime-end-form", "#utc-offset-end-form",
	"#date-exclusive-bound-form"
);