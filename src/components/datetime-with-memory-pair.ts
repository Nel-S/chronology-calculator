import {ElementUtils} from "../util.js";
import {DatetimeWithMemory} from "./datetime-with-memory.js";

export class DatetimeWithMemoryPair {
	startDatetime: DatetimeWithMemory;
	endDatetime: DatetimeWithMemory;
	exclusiveDatetimes: HTMLInputElement;

	lastSeenList: string;
	lastSeenModeRange: string;

	constructor(
		startDatetimeID: string, startUTCOffsetID: string,
		endDatetimeID: string, endUTCOffsetID: string,
		exclusiveDatetimesID: string
	) {
		this.startDatetime = new DatetimeWithMemory(startDatetimeID, startUTCOffsetID);
		this.endDatetime = new DatetimeWithMemory(endDatetimeID, endUTCOffsetID);
		this.exclusiveDatetimes = ElementUtils.getElementOrThrow<HTMLInputElement>(exclusiveDatetimesID);
		this.lastSeenModeRange = this.lastSeenList = "";
		
		this.startDatetime.hide();
		this.endDatetime.hide();
		this.exclusiveDatetimes.checked = false;
		ElementUtils.hideElement(this.exclusiveDatetimes);

		// Event listeners for datememories
		window.addEventListener("list-change", (e) => {
			if (!(e instanceof CustomEvent)) throw new Error("Custom event listener did not receive a CustomEvent.");
			this.lastSeenList = e.detail?.selection ?? "";
			this.updateConfigurations();
		});
		window.addEventListener("mode-range-change", (e) => {
			if (!(e instanceof CustomEvent)) throw new Error("Custom event listener did not receive a CustomEvent.");
			this.lastSeenModeRange = e.detail?.selection ?? "";
			this.updateConfigurations();
		});
	}

	updateConfigurations() {
		// if (this.lastSeenList /* TODO: and list is of high resolution... */) {
		// 	this.startDatetime.toHighResolution();
		// 	this.endDatetime.toHighResolution();
		// } else {
		// 	this.startDatetime.toLowResolution();
		// 	this.endDatetime.toLowResolution();
		// }
		if (this.lastSeenList == "From URL" || this.lastSeenList == "From File Upload") {
			this.startDatetime.hide();
			this.endDatetime.hide();
			ElementUtils.hideElement(this.exclusiveDatetimes);
			return;
		}
		ElementUtils.showElement(this.exclusiveDatetimes);
		if (this.lastSeenModeRange.endsWith("Start Date")) {
			this.startDatetime.show();
			this.endDatetime.hide();
			return;
		}
		if (this.lastSeenModeRange.endsWith("End Date")) {
			this.startDatetime.hide();
			this.endDatetime.show();
			return;
		}
		this.startDatetime.show();
		this.endDatetime.show();
	}

	query(): [{lower: Date, upper: Date}, boolean] | null {

		// let startSamplingMode: "start" | "end" | null = null;
		// let endSamplingMode: "start" | "end" | null = null;
		// switch (this.lastSeenModeRange) {
		// 	case "Before Start Date":
		// 		if (this.exclusiveDatetimes.checked) startSamplingMode = "start";
		// 		else startSamplingMode = "end";
		// 		break;
		// 	case "After Start Date":
		// 		if (this.exclusiveDatetimes.checked) startSamplingMode = "end";
		// 		else startSamplingMode = "start";
		// 		break;
		// 	case "Before End Date":
		// 		if (this.exclusiveDatetimes.checked) endSamplingMode = "start";
		// 		else endSamplingMode = "end";
		// 		break;
		// 	case "After End Date":
		// 		if (this.exclusiveDatetimes.checked) endSamplingMode = "end";
		// 		else endSamplingMode = "start";
		// 		break;
		// 	case "Between Dates":
		// 		if (this.exclusiveDatetimes.checked) startSamplingMode = "end";
		// 		else startSamplingMode = "start";
		// 		if (this.exclusiveDatetimes.checked) endSamplingMode = "start";
		// 		else endSamplingMode = "end";
		// 		break;
		// 	case "Not Between Dates":
		// 		if (this.exclusiveDatetimes.checked) startSamplingMode = "start";
		// 		else startSamplingMode = "end";
		// 		if (this.exclusiveDatetimes.checked) endSamplingMode = "end";
		// 		else endSamplingMode = "start";
		// 		break;
		// }
		const startSamplingMode = this.exclusiveDatetimes.checked === (
			["Before Start Date", "Not Between Dates"].includes(this.lastSeenModeRange)
		) ? "start" : "end";
		const endSamplingMode = this.exclusiveDatetimes.checked === (
			["Before End Date", "Between Dates"].includes(this.lastSeenModeRange)
		) ? "start" : "end";

		const startDate = this.startDatetime.read(startSamplingMode);
		if (!startDate) return null;
		const endDate = this.endDatetime.read(endSamplingMode);
		if (!endDate) return null;

		return [{lower: startDate, upper: endDate}, this.exclusiveDatetimes.checked];
	}
}