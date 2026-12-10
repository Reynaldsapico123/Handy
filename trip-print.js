(() => {
  window.renderHandyTripPrintSummary = (kit, days, includeNotes, formatters) => {
    const appendNotes = (parent, text) => {
      if (!includeNotes || !text) return;
      const note = document.createElement("p");
      note.className = "print-trip-note";
      note.textContent = `Notes: ${text}`;
      parent.append(note);
    };

    document.querySelector("#printTripName").textContent = kit.name;
    document.querySelector("#printTripDestination").textContent =
      window.formatHandyTravelDestination?.(kit) || kit.destination;
    document.querySelector("#printTripTimeZone").textContent = kit.timeZone;
    document.querySelector("#printTripDates").textContent =
      kit.startDate && kit.endDate
        ? `${formatters.date(kit.startDate)} – ${formatters.date(kit.endDate)}`
        : kit.startDate
          ? `Starts ${formatters.date(kit.startDate)}`
          : kit.endDate
            ? `Ends ${formatters.date(kit.endDate)}`
            : "Not set";
    document.querySelector("#printTripCurrency").textContent =
      `${kit.homeCurrency} to ${kit.destinationCurrency}`;

    const budget = kit.budget || { limit: 0, currency: kit.homeCurrency, expenses: [] };
    const spent = budget.expenses.reduce((sum, expense) => sum + expense.amount, 0);
    const remaining = budget.limit - spent;
    document.querySelector("#printTripBudget").textContent =
      `${formatters.budget(spent, budget.currency)} spent · ${formatters.budget(remaining, budget.currency)} remaining`;

    const checklist = kit.checklist || [];
    const done = checklist.filter((item) => item.done).length;
    document.querySelector("#printTripChecklist").textContent =
      `${done} of ${checklist.length} complete`;
    const checklistList = document.querySelector("#printTripChecklistList");
    checklistList.replaceChildren();
    if (!checklist.length) {
      const empty = document.createElement("li");
      empty.textContent = "No checklist items";
      checklistList.append(empty);
    } else {
      checklist.forEach((item) => {
        const listItem = document.createElement("li");
        listItem.textContent = `${item.done ? "☑" : "☐"} ${item.text}`;
        checklistList.append(listItem);
      });
    }

    const timeline = document.querySelector("#printTripTimeline");
    timeline.replaceChildren();
    const events = (kit.itinerary || []).slice().sort((a, b) => a.dateTime.localeCompare(b.dateTime));
    if (!events.length) {
      const empty = document.createElement("li");
      empty.textContent = "No timeline events";
      timeline.append(empty);
    } else {
      events.forEach((event) => {
        const listItem = document.createElement("li");
        listItem.textContent =
          `${formatters.dateTime(event.dateTime)} — ${event.title}` +
          `${event.location ? ` · ${event.location}` : ""}`;
        appendNotes(listItem, event.notes);
        timeline.append(listItem);
      });
    }

    const daysList = document.querySelector("#printTripDays");
    daysList.replaceChildren();
    if (!days.length) {
      const empty = document.createElement("li");
      empty.textContent = "No itinerary days";
      daysList.append(empty);
    } else {
      days.forEach((day) => {
        const dayItem = document.createElement("li");
        dayItem.className = "print-trip-day";
        const title = document.createElement("strong");
        title.textContent = day.title;
        dayItem.append(title);
        if (day.date) {
          const date = document.createElement("p");
          date.textContent = formatters.date(day.date);
          dayItem.append(date);
        }
        appendNotes(dayItem, day.notes);

        if (day.items.length) {
          const activities = document.createElement("ul");
          day.items.forEach((activity) => {
            const activityItem = document.createElement("li");
            const activityTitle = document.createElement("strong");
            activityTitle.textContent =
              [activity.time, activity.title].filter(Boolean).join(" · ");
            activityItem.append(activityTitle);
            if (activity.location) {
              const location = document.createElement("p");
              location.textContent = `Location: ${activity.location}`;
              activityItem.append(location);
            }
            appendNotes(activityItem, activity.notes);
            activities.append(activityItem);
          });
          dayItem.append(activities);
        }
        daysList.append(dayItem);
      });
    }

    const noteSection = document.querySelector("#printTripNoteSection");
    if (includeNotes && kit.qrNote) {
      document.querySelector("#printTripNote").textContent = kit.qrNote;
      noteSection.hidden = false;
    } else {
      noteSection.hidden = true;
    }
  };
})();
