const root = document.getElementById("fixture");
const tests = [];
const test = (name, run) => tests.push({ name, run });
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

function equal(actual, expected) {
  if (actual !== expected) {
    throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

async function fixture(attributes = {}) {
  const form = document.createElement("form");
  form.id = "test-form";
  const input = document.createElement("input");
  const label = document.createElement("label");
  label.textContent = "Address";
  for (const [key, value] of Object.entries({ type: "ipv4", name: "ip", id: "ip", ...attributes })) {
    input.setAttribute(key, value);
  }
  label.htmlFor = input.id;
  form.append(label, input);
  root.replaceChildren(form);
  await tick();
  const field = form.querySelector(".ipv4-container");
  const octets = [...form.querySelectorAll(".ipv4-input")];
  equal(octets.length, 4);
  return { form, field, octets, label };
}

function edit(input, value) {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function paste(input, value) {
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: { getData: () => value } });
  input.dispatchEvent(event);
}

test("Initial markup and label", () => {
  equal(document.getElementById("ip").value, "192.0.2.1");
  equal(root.querySelector("label").control, root.querySelector(".ipv4-input"));
});

test("Setter, hidden input and submission agree on canonical values", async () => {
  const { field, form } = await fixture();
  field.value = "000.001.010.255";
  equal(new FormData(form).getAll("ip").join(), "0.1.10.255");
  form.elements.namedItem("ip").value = "255.255.255.255";
  equal(field.value, "255.255.255.255");
  field.value = "";
  equal(new FormData(form).get("ip"), "");
});

test("A malformed assignment cannot become a different, valid address", async () => {
  const { field, form } = await fixture();
  for (const value of ["1a2.3.4.5", "+1.2.3.4", "0000.2.3.4", "1.2.3", "1..3.4", "1.2.3.256"]) {
    field.value = "1.2.3.4";
    field.value = value;
    equal(field.value, "");
    equal(new FormData(form).get("ip"), "");
  }
});

test("Optional partial address blocks native validation until corrected or cleared", async () => {
  const { form, octets } = await fixture();
  equal(form.checkValidity(), true);
  edit(octets[0], "1");
  equal(form.checkValidity(), false);
  edit(octets[0], "");
  equal(form.checkValidity(), true);
  edit(octets[0], "256");
  equal(octets[0].validity.valid, false);
  edit(octets[0], "255");
  equal(octets[0].validity.valid, true);
  equal(octets[0].classList.contains("error"), false);
});

test("Invalid fields are caught before application submit listeners", async () => {
  const { form, octets, field } = await fixture();
  let submissions = 0;
  form.addEventListener("submit", event => {
    event.preventDefault();
    submissions++;
  });
  edit(octets[0], "5");
  form.requestSubmit();
  equal(submissions, 0);
  field.value = "1.2.3.4";
  form.requestSubmit();
  equal(submissions, 1);
});

test("Required, disabled and readOnly apply to the whole field", async () => {
  const { form, field, octets } = await fixture({ required: "", disabled: "" });
  equal(form.checkValidity(), true);
  equal(new FormData(form).has("ip"), false);
  field.disabled = false;
  equal(form.checkValidity(), false);
  field.required = false;
  equal(form.checkValidity(), true);
  field.value = "1.2.3.4";
  field.readOnly = true;
  equal(octets.every(input => input.readOnly), true);
  paste(octets[0], "5.6.7.8");
  equal(new FormData(form).get("ip"), "1.2.3.4");
});

test("Programmatic assignment preserves focus and is silent", async () => {
  const { field, label } = await fixture();
  const button = document.createElement("button");
  root.append(button);
  button.focus();
  let events = 0;
  field.addEventListener("input", () => events++);
  field.value = "1.2.3.4";
  equal(document.activeElement, button);
  equal(events, 0);
  field.focus();
  equal(document.activeElement, label.control);
  field.blur();
  equal(field.contains(document.activeElement), false);
});

test("Pasting a full address from any segment updates the whole field once", async () => {
  const { field, octets } = await fixture({ value: "1.2.3.4" });
  let events = 0;
  field.addEventListener("input", () => events++);
  paste(octets[2], "192.0.2.255");
  equal(field.value, "192.0.2.255");
  equal(events, 1);
  paste(octets[1], "42");
  equal(field.value, "192.42.2.255");
  paste(octets[2], "10.20");
  equal(field.value, "192.42.10.20");
});

test("Malformed or overflowing paste does not silently overwrite an address", async () => {
  const { field, octets } = await fixture({ value: "1.2.3.4" });
  for (const text of ["42.1.2.3.4", "1a2.3.4.5", "10.20.30.40/24", "10.2.300.4"]) {
    paste(octets[0], text);
    equal(field.value, "1.2.3.4");
  }
});

test("Full dotted input from autofill is distributed, even on a later segment", async () => {
  const { octets, field } = await fixture();
  edit(octets[1], "192.0.2.8");
  equal(field.value, "192.0.2.8");
});

test("Reset restores the original address in the UI and FormData", async () => {
  const { form, field, octets } = await fixture({ value: "1.2.3.4" });
  edit(octets[0], "42");
  equal(new FormData(form).get("ip"), "42.2.3.4");
  form.reset();
  equal(new FormData(form).get("ip"), "1.2.3.4");
  await tick();
  equal(octets.map(input => input.value).join("."), "1.2.3.4");
  equal(field.value, "1.2.3.4");
});

test("Canceling reset preserves an invalid edit and its error state", async () => {
  const { form, field, octets } = await fixture({ value: "1.2.3.4" });
  edit(octets[1], "256");
  form.addEventListener("reset", event => event.preventDefault(), { once: true });
  form.reset();
  await tick();
  equal(octets[1].value, "256");
  equal(octets[1].classList.contains("error"), true);
  equal(field.value, "");
  equal(new FormData(form).get("ip"), "");
});

test("External form owns the value and validation", async () => {
  const owner = document.createElement("form");
  owner.id = "owner";
  const { form, field } = await fixture({ form: "owner", required: "" });
  root.append(owner);
  equal(form.checkValidity(), true);
  equal(owner.checkValidity(), false);
  field.value = "1.2.3.4";
  equal(new FormData(owner).get("ip"), "1.2.3.4");
  equal(new FormData(form).has("ip"), false);
});

test("Removing a field removes its submitted value", async () => {
  const { field, form } = await fixture({ value: "1.2.3.4" });
  field.remove();
  equal(new FormData(form).has("ip"), false);
});

test("Labels work with punctuation in IDs and whitespace in class lists", async () => {
  const { label, octets, field } = await fixture({ id: 'net"work', class: " a  b\tc " });
  equal(label.control, octets[0]);
  equal(field.classList.contains("c"), true);
});

test("RTL documents keep addresses in network order", async () => {
  const { octets, field } = await fixture({ value: "1.2.3.4" });
  field.parentElement.dir = "rtl";
  equal(octets[0].getBoundingClientRect().left < octets[3].getBoundingClientRect().left, true);
});

test("A full paste starting with three digits ends on the last octet", async () => {
  const { octets } = await fixture();
  octets[0].focus();
  paste(octets[0], "192.0.2.1");
  equal(document.activeElement, octets[3]);
});

test("A period entered without keydown advances without clearing the octet", async () => {
  const { octets } = await fixture();
  edit(octets[0], "12");
  octets[0].value = "12.";
  octets[0].dispatchEvent(new InputEvent("input", { data: ".", bubbles: true }));
  equal(octets[0].value, "12");
  equal(document.activeElement, octets[1]);
});

test("A fourth digit cannot replace a three-digit octet", async () => {
  const { field, octets } = await fixture({ value: "10.0.0.123" });
  edit(octets[3], "1234");
  equal(field.value, "10.0.0.123");
});

test("One change event on leaving the group, with the final address", async () => {
  const { field, octets } = await fixture();
  const changes = [];
  field.addEventListener("change", event => changes.push(event.target.value));
  field.focus();
  edit(octets[0], "192");
  paste(octets[1], "0.2.1");
  equal(changes.length, 0);
  field.blur();
  equal(changes.join(), "192.0.2.1");
});

test("Custom form errors and renaming apply to the composite field", async () => {
  const { form, field } = await fixture({ value: "10.0.0.1" });
  field.name = "host";
  equal(field.form, form);
  equal(new FormData(form).get("host"), "10.0.0.1");
  field.setCustomValidity("Address already used");
  equal(field.validationMessage, "Address already used");
  equal(form.checkValidity(), false);
  field.setCustomValidity("");
  equal(field.reportValidity(), true);
});

test("Partial paste updates just the octets that fit, or none if it overflows", async () => {
  const { field, octets } = await fixture({ value: "1.2.3.4" });
  paste(octets[2], "20.30");
  equal(field.value, "1.2.20.30");
  paste(octets[2], "40.50.60");
  equal(field.value, "1.2.20.30");
});

test("Pasting in the fourth octet distinguishes one octet from a full address", async () => {
  const { field, octets, form } = await fixture({ value: "1.2.3.4" });
  octets[3].focus();
  for (const [text, expected] of [
    ["50.60", "1.2.3.4"],
    ["50", "1.2.3.50"],
    ["192.0.2.255", "192.0.2.255"]
  ]) {
    paste(octets[3], text);
    equal(field.value, expected);
    equal(new FormData(form).get("ip"), expected);
  }
});

test("An initialized field can move to another form and reset there", async () => {
  const { field, form } = await fixture({ value: "1.2.3.4" });
  const other = document.createElement("form");
  root.append(other);
  other.append(field);
  field.value = "10.0.0.1";
  form.reset();
  equal(new FormData(other).get("ip"), "10.0.0.1");
  other.reset();
  equal(new FormData(other).get("ip"), "1.2.3.4");
});

test("A field named elements resets like any other field", async () => {
  const { field, form } = await fixture({ value: "1.2.3.4", name: "elements" });
  field.value = "10.0.0.1";
  form.reset();
  equal(new FormData(form).get("elements"), "1.2.3.4");
});

test("A read-only field still submits its value but ignores paste", async () => {
  const { form, octets } = await fixture({ readonly: "", value: "10.0.0.1" });
  paste(octets[0], "1.2.3.4");
  equal(new FormData(form).get("ip"), "10.0.0.1");
  equal(octets.every(input => !input.willValidate), true);
});

test("A required field with an initial value restores validity on reset", async () => {
  const { field, octets, form } = await fixture({ required: "", value: "10.0.0.1" });
  edit(octets[1], "256");
  equal(field.checkValidity(), false);
  form.reset();
  equal(field.checkValidity(), true);
  equal(octets[1].classList.contains("error"), false);
  equal(new FormData(form).get("ip"), "10.0.0.1");
});

test("A dynamic field respects its own language and identifies each octet", async () => {
  const { label, octets, field } = await fixture({ required: "", lang: "es-MX" });
  equal(field.validationMessage, "Complete este campo.");
  equal(label.control, octets[0]);
  equal(new Set(octets.map(input => input.getAttribute("aria-label"))).size, 4);
});

const languages = {
  en: /Invalid/, es: /válido/, fr: /invalide/, it: /valido/, pt: /inválido/, de: /Ungültig/,
  zh: /八位/, ja: /オクテット/, ko: /[가-힣]/, hi: /[\u0900-\u097f]/,
  bn: /[\u0980-\u09ff]/, ur: /[\u0600-\u06ff]/, xx: /Invalid/
};
for (const [language, pattern] of Object.entries(languages)) {
  test(`Validation messages for ${language}`, async () => {
    document.documentElement.lang = language + "-XX";
    const { octets } = await fixture();
    edit(octets[0], "256");
    equal(pattern.test(octets[0].validationMessage), true);
    equal(octets[1].validationMessage.length > 0, true);
  });
}

window.addEventListener("load", async () => {
  const results = document.getElementById("results");
  let failures = 0;
  for (const { name, run } of tests) {
    const item = document.createElement("li");
    try {
      await run();
      item.textContent = "PASS — " + name;
    } catch (error) {
      failures++;
      item.textContent = "FAIL — " + name + " — " + error.message;
    } finally {
      document.documentElement.lang = "en";
      results.append(item);
    }
  }
  root.replaceChildren();
  document.getElementById("summary").value = `${tests.length - failures}/${tests.length} passed`;
});
