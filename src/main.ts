import "./assets/style.css";
import {DatetimeWithMemoryPair} from "./components/datetime-with-memory-pair.js";
import {ListSelector} from "./components/list-selector.js";
import {ModeOrderSelector} from "./components/mode-order-selector.js";
import {ModeRangeSelector} from "./components/mode-range-selector.js";
import {OutputWindow} from "./components/output-window.js";
import {type TimeseriesList} from "./lists.js";

const modeOrder = new ModeOrderSelector(
	"#mode-form-order",
	"#mode-form-split-by-metadata"
);
const modeRange = new ModeRangeSelector(
	"#mode-form-range"
);
const listSelector = new ListSelector(
	"#list-form",
	"#list-form-url",
	"#list-form-file-upload"
);
const datetimes = new DatetimeWithMemoryPair(
	"#datetime-start-form", "#utc-offset-start-form",
	"#datetime-end-form", "#utc-offset-end-form",
	"#date-exclusive-bound-form"
);
const outputWindow = new OutputWindow(
	"#output-container",
	"#list-last-updated"
);

async function initialize(): Promise<void> {
	// Reset list cache.
	await caches.delete("chronological-calculator-list-cache");

	// Add event listeners.
	modeOrder.orderSelector.element.addEventListener("input", async function(){await recalculate();});
	modeOrder.typeSelector.addEventListener("input", async function(){await recalculate();});
	modeRange.rangeSelector.element.addEventListener("input", async function(){await recalculate();});

	listSelector.listSelector.element.addEventListener("input", async function(){await onListSelectorChange();});
	listSelector.urlForm.addEventListener("change", async function(){outputWindow.write("[Processing...]"); await onNewList();});
	listSelector.fileForm.addEventListener("change", async function(){outputWindow.write("[Processing...]");await onNewList();});

	datetimes.startDatetime.dateElement.addEventListener("input", async function(){await recalculate();});
	datetimes.startDatetime.utcOffsetElement.element.addEventListener("input", async function(){await recalculate();});
	datetimes.endDatetime.dateElement.addEventListener("input", async function(){await recalculate();});
	datetimes.endDatetime.utcOffsetElement.element.addEventListener("input", async function(){await recalculate();});
	datetimes.exclusiveDatetimes.addEventListener("input", async function(){await recalculate();});
}

// Function to run whenever the selected list changes.
async function onListSelectorChange(): Promise<void> {
	/* Check if a Custom option was selected (in which case input elements' visibilities need
	   to be updated, but otherwise a recalculation doesn't need to be performed). */
	const selection = listSelector.listSelector.selection.label;
	if (selection == "From URL" || selection == "From File Upload") return;
	// Otherwise, perform a recalculation.
	await onNewList();
}

async function onNewList(): Promise<void> {
	const list = await listSelector.query();
	if (!list) {
		outputWindow.write(`[Invalid list]`);
		return;
	}

	outputWindow.write(`[Calculating...]`);
	updateDatetimeResolution(list);
	outputWindow.setLastUpdated(list.lastModified, list.lastModifiedPossiblyUnknown);
	await recalculate();
}

// Update the datetime resolution to match the current list.
function updateDatetimeResolution(list: TimeseriesList): boolean {
	if (list && list.highResolution) {
		datetimes.startDatetime.toHighResolution();
		datetimes.endDatetime.toHighResolution();
		return true;
	}
	datetimes.startDatetime.toLowResolution();
	datetimes.endDatetime.toLowResolution();
	return false;
}

async function recalculate(): Promise<void> {
	const list = await listSelector.query();
	if (!list) {
		outputWindow.write("[Invalid list]");
		return;
	}
	const datetimesValue = datetimes.query();
	if (!datetimesValue) {
		outputWindow.write("[Invalid date(s)]");
		return;
	}
	
	// console.log(`Dates:`, dates);
	const entryIndexRanges = modeRange.evaluate(list, ...datetimesValue);
	// console.log(`Entry index ranges:`, entryIndexRanges);
	const entriesOrMetadata = modeOrder.evaluate(list, entryIndexRanges);
	// console.log(`Entry lists:`, entriesOrMetadata, entriesOrMetadata.length);
	outputWindow.printEntries(list, entriesOrMetadata);
}

window.addEventListener("DOMContentLoaded", initialize);