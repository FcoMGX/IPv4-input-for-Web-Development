# IPv4 Input Handler

A dependency-free JavaScript plugin for entering an IPv4 address in four connected text boxes. The form submits one value under the original field name.

## Installation

Include the script once in the document head.

```html
<script src="https://fcomgx.github.io/IPv4-input-for-Web-Development/ipv4Script.min.js"></script>
```

Use the plugin's `type="ipv4"` marker in your form. The browser treats this as a text input until the script initializes. The following example starts with an address and requires a complete value before submission.

```html
<form method="post">
  <label for="host">Server address</label>
  <input type="ipv4" id="host" name="server_ip" value="192.0.2.1" required>
  <button type="submit">Save</button>
  <button type="reset">Reset</button>
</form>
```

The GitHub Pages URL follows the default branch. For a fixed version, download [v2.1.0](https://github.com/FcoMGX/IPv4-input-for-Web-Development/releases/tag/v2.1.0) and serve `ipv4Script.min.js` yourself.

## Editing and pasting

Type up to three decimal digits per octet. A period or a valid third digit moves focus forward. Backspace in an empty octet moves back. The left and right arrow keys cross octet boundaries at the edges of the text.

A complete address replaces all four octets, regardless of which one has focus. A shorter paste starts at the focused octet and must fit. Each row starts with `1.2.3.4`.

| Focus | Pasted text | Result |
| --- | --- | --- |
| Third octet | `20.30` | `1.2.20.30` |
| Fourth octet | `50` | `1.2.3.50` |
| Fourth octet | `50.60` | `1.2.3.4` (unchanged) |
| Fourth octet | `192.0.2.255` | `192.0.2.255` |

Malformed pastes leave the existing value intact. The plugin also distributes dotted input supplied by the browser. Leading zeros are interpreted in decimal and removed from the submitted address.

## Reading and setting the value

After initialization, the original ID and custom classes identify the visible group. Read its `value` to get the complete address or an empty string. Assigning a value does not move focus or fire user-edit events.

```javascript
const host = document.getElementById("host");
host.value = "192.168.1.1";
console.log(host.value); // "192.168.1.1"
console.log(new FormData(host.form).get("server_ip")); // "192.168.1.1"

host.addEventListener("input", event => {
  console.log(event.currentTarget.value);
});
host.addEventListener("change", event => {
  console.log(event.currentTarget.value);
});
```

Use `input` for live edits. A bubbling `change` fires on the group when focus leaves it after a change. Moving between octets keeps the edit in progress.

The group exposes `focus()`, `blur()`, `name`, `form`, `required`, `readOnly`, `disabled`, `checkValidity()`, `reportValidity()`, `validationMessage` and `setCustomValidity(message)`. Clear your own custom error with `setCustomValidity("")`.

jQuery's `.val()` reads and writes the same value.

```javascript
$("#host").val("10.0.0.5");
console.log($("#host").val()); // "10.0.0.5"
```

Assigning an invalid nonempty string clears the field and logs a localized warning. Assigning `""` clears it silently.

### Dynamic inputs

The script also initializes inputs added to the document later. Set their attributes before inserting them. The mutation observer processes additions asynchronously.

```javascript
const gateway = document.createElement("input");
gateway.setAttribute("type", "ipv4");
gateway.name = "gateway";
gateway.setAttribute("aria-label", "Gateway");
document.querySelector("form").append(gateway);
```

## Validation and forms

- Each octet must contain one to three digits in the range 0–255. A completely empty address is valid only for optional fields.
- Native validation runs before the form's `submit` handler. Use `form.requestSubmit()` for programmatic submission with validation.
- `disabled` excludes the field from submission. `readonly` keeps its value in the form. The `form` attribute can associate the field with a form elsewhere in the document.
- A form reset restores the original address. Canceling the reset preserves the edit.
- The script uses the nearest `lang` attribute, then the browser language, with English as the fallback. Messages are available in English, Spanish, French, Italian, Portuguese, German, Chinese, Japanese, Korean, Hindi, Bengali and Urdu. Octets remain in left-to-right order on right-to-left pages.

Always validate the address on the server as well. A browser can submit arbitrary form data, including values from hidden inputs. See [MDN on constraint validation](https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Constraint_validation).

## Styling and integration

The plugin supplies these defaults. Override them in your stylesheet.

```css
.ipv4-input {
  width: 35px;
  text-align: center;
}

.ipv4-container {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  vertical-align: middle;
}

.ipv4-container span {
  margin: 0 5px;
}

.ipv4-input.error {
  background-color: #ffcccc;
}
```

Reserve `.ipv4-container`, `.ipv4-input` and `.ipv4-hidden-input` for the plugin. In v2.1.0 the hidden input lives **inside** the group so it moves and disappears with the visible controls. Use `.ipv4-input` to select the four editable octets. The hidden input retains the original name and, when an ID exists, the `-hidden` ID suffix.

## Testing and building

Open [tests/index.html](tests/index.html) in a browser to run the regression suite against the source script. The invalid assignment cases intentionally produce console warnings. The tests need no server or dependencies.

Regenerate the production script with the same minifier version used for this release.

```sh
npx --yes --ignore-scripts terser@5.51.4 ipv4Script.js -c -m -o ipv4Script.min.js
```
