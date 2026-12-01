import "./assets/style.css";
import {datetimes} from "./components/datetime-with-memory-pair.js";
import {listSelector} from "./components/list-selector.js";
import {modeOrder} from "./components/mode-order-selector.js";
import {modeRange} from "./components/mode-range-selector.js";
import {outputWindow} from "./components/output-window.js";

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
	const selection = listSelector.listSelector.selection.value;
	if (!selection || !selection.length) return;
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
	outputWindow.setLastUpdated(list.lastModified, list.lastModifiedPossiblyUnknown);
	await recalculate();
}

async function recalculate(): Promise<void> {
	const list = await listSelector.query();
	if (!list) {
		outputWindow.write("[Invalid list]");
		return;
	}
	const datetimesValue = datetimes.query();
	/* TODO: Don't throw an error message if the invalid date isn't even needed by the currently-selected
	   mode range. */
	if (!datetimesValue) {
		outputWindow.write("[Invalid date(s)]");
		return;
	}
	
	// console.log(`Dates:`, datetimesValue);
	const entryIndexRanges = modeRange.evaluate(list, ...datetimesValue);
	// console.log(`Entry index ranges:`, entryIndexRanges);
	const entriesOrMetadata = modeOrder.evaluate(list, entryIndexRanges);
	// console.log(`Entry lists:`, entriesOrMetadata, entriesOrMetadata.length);
	outputWindow.printEntries(list, entriesOrMetadata);
}

window.addEventListener("DOMContentLoaded", initialize);