(() => {
  const nonce = document.currentScript?.nonce;
  const selector = 'input[type="ipv4" i]';
  const resetFields = new WeakMap();

  // Invalid octet, incomplete address and invalid programmatic assignment.
  const messages = {
    en: ["Invalid octet.", "Please fill out this field.",
      value => `The specified value '${value}' is not a valid IPv4 address.`],
    es: ["Octeto no válido.", "Complete este campo.",
      value => `El valor especificado '${value}' no es una dirección IPv4 válida.`],
    fr: ["Octet invalide.", "Veuillez remplir ce champ.",
      value => `La valeur spécifiée '${value}' n'est pas une adresse IPv4 valide.`],
    it: ["Ottetto non valido.", "Compila questo campo.",
      value => `Il valore specificato '${value}' non è un indirizzo IPv4 valido.`],
    pt: ["Octeto inválido.", "Preencha este campo.",
      value => `O valor especificado '${value}' não é um endereço IPv4 válido.`],
    de: ["Ungültiges Oktett.", "Füllen Sie dieses Feld aus.",
      value => `Der angegebene Wert '${value}' ist keine gültige IPv4-Adresse.`],
    zh: ["无效的八位字节。", "请填写此字段。",
      value => `指定的值 '${value}' 不是有效的 IPv4 地址。`],
    ja: ["無効なオクテットです。", "このフィールドに入力してください。",
      value => `指定された値 '${value}' は有効なIPv4アドレスではありません。`],
    ko: ["유효하지 않은 옥텟입니다.", "이 필드를 입력하세요.",
      value => `지정한 값 '${value}'은(는) 유효한 IPv4 주소가 아닙니다.`],
    hi: ["अमान्य ऑक्टेट।", "कृपया यह फ़ील्ड भरें।",
      value => `दिया गया मान '${value}' मान्य IPv4 पता नहीं है।`],
    bn: ["অক্টেটটি সঠিক নয়।", "অনুগ্রহ করে এই ঘরটি পূরণ করুন।",
      value => `প্রদত্ত মান '${value}' একটি বৈধ IPv4 ঠিকানা নয়।`],
    ur: ["آکٹیٹ درست نہیں ہے۔", "براہِ کرم یہ خانہ پُر کریں۔",
      value => `دی گئی قدر '${value}' درست IPv4 پتہ نہیں ہے۔`],
  };

  function getMessages(field) {
    const language = field.closest("[lang]")?.lang || navigator.languages?.[0] || navigator.language || "en";
    return messages[language.slice(0, 2).toLowerCase()] || messages.en;
  }

  const isOctet = value => /^\d{1,3}$/.test(value) && Number(value) <= 255;
  const normalize = value => isOctet(value) ? String(Number(value)) : value;

  function parse(value) {
    const text = value.trim();
    if (text.length > 15) return null;
    const parts = text.split(".");
    return parts.length <= 4 && parts.every(isOctet) ? parts.map(normalize) : null;
  }

  function createIPv4Input(original) {
    const field = document.createElement("div");
    field.classList.add("ipv4-container", ...original.classList);
    field.dir = "ltr";
    field.setAttribute("role", "group");
    if (original.id) field.id = original.id;
    if (original.lang) field.lang = original.lang;
    const labels = Array.from(original.labels);
    const label = original.getAttribute("aria-label") || labels.map(item => item.textContent.trim()).join(" ") || "IPv4";
    if (original.hasAttribute("aria-labelledby")) {
      field.setAttribute("aria-labelledby", original.getAttribute("aria-labelledby"));
    } else {
      field.setAttribute("aria-label", label);
    }

    const hidden = document.createElement("input");
    hidden.type = "hidden";
    hidden.className = "ipv4-hidden-input";
    if (original.name) hidden.name = original.name;
    if (original.id) hidden.id = original.id + "-hidden";
    hidden.disabled = original.disabled;

    const octets = [];
    for (let i = 0; i < 4; i++) {
      const input = document.createElement("input");
      input.type = "text";
      input.inputMode = "numeric";
      // Some engines truncate autofill before the input event. Leave room
      // for a full address plus one character to detect an overlong value.
      input.maxLength = 16;
      input.className = "ipv4-input";
      input.disabled = original.disabled;
      input.readOnly = original.readOnly;
      input.required = original.required;
      input.setAttribute("aria-label", `${label} (${i + 1}/4)`);
      for (const attr of ["aria-describedby", "autocomplete", "tabindex"]) {
        if (original.hasAttribute(attr)) input.setAttribute(attr, original.getAttribute(attr));
      }
      if (i === 0 && original.id) {
        input.id = original.id + "_octet_1";
        for (const item of labels) item.htmlFor = input.id;
      }
      if (i > 0) {
        const separator = document.createElement("span");
        separator.textContent = ".";
        separator.setAttribute("aria-hidden", "true");
        field.append(separator);
      }
      octets.push(input);
      field.append(input);
    }

    // Keep the submitted value with the UI when it is moved or removed.
    field.append(hidden);
    if (original.hasAttribute("form")) {
      for (const input of [...octets, hidden]) input.setAttribute("form", original.getAttribute("form"));
    }

    let customError = "";
    let committed;
    let previousValues;
    const values = () => octets.map(input => normalize(input.value));
    const getValue = () => {
      const parts = values();
      return parts.every(isOctet) ? parts.join(".") : "";
    };

    // Native validation must be up to date before checkValidity() or submit.
    function sync() {
      const [invalid, incomplete] = getMessages(field);
      previousValues = octets.map(input => input.value);
      const hasData = previousValues.some(Boolean);
      for (const input of octets) {
        const bad = input.value !== "" && !isOctet(input.value);
        const missing = input.value === "" && (hasData || input.required);
        input.classList.toggle("error", bad);
        const message = bad ? invalid : missing ? incomplete : "";
        input.setCustomValidity(input === octets[0] && customError ? customError : message);
      }
      hidden.setAttribute("value", getValue());
    }

    function address(value) {
      if (!value || typeof value !== "string") return [];
      const parts = parse(value);
      if (parts?.length === 4) return parts;
      const [, , warn] = getMessages(field);
      // Avoid echoing arbitrary text into the host application's logs.
      console.warn(warn(/^[0-9.]{1,15}$/.test(value) ? value : "…"));
      return [];
    }

    function setValue(value) {
      const parts = address(value);
      octets.forEach((input, i) => { input.value = parts[i] || ""; });
      committed = values().join(".");
      sync();
    }

    function flag(property) {
      return {
        get: () => octets[0][property],
        set(value) {
          for (const input of octets) input[property] = value;
          if (property === "disabled") hidden.disabled = value;
          sync();
        }
      };
    }

    const firstInvalid = () => octets.find(input => input.willValidate && !input.validity.valid);
    Object.defineProperties(field, {
      value: { get: getValue, set: setValue },
      name: { get: () => hidden.name, set: name => { hidden.name = name; } },
      form: { get: () => hidden.form },
      disabled: flag("disabled"),
      readOnly: flag("readOnly"),
      required: flag("required"),
      validationMessage: { get: () => firstInvalid()?.validationMessage || "" }
    });
    Object.defineProperty(hidden, "value", { get: getValue, set: setValue });
    field.focus = options => octets[0].focus(options);
    field.blur = () => {
      if (field.contains(document.activeElement)) document.activeElement.blur();
    };
    field.checkValidity = () => firstInvalid()?.checkValidity() ?? true;
    field.reportValidity = () => firstInvalid()?.reportValidity() ?? true;
    field.setCustomValidity = message => {
      customError = String(message);
      sync();
    };

    // A complete address replaces all four octets, even when pasted mid-field.
    function distribute(text, index) {
      const parts = parse(text);
      if (!parts) return false;
      const start = parts.length === 4 ? 0 : index;
      if (start + parts.length > 4) return false;
      parts.forEach((part, i) => { octets[start + i].value = part; });
      sync();
      octets[Math.min(start + parts.length, 3)].focus();
      return true;
    }

    octets.forEach((input, i) => {
      input.addEventListener("paste", event => {
        if (!event.clipboardData || input.readOnly || input.matches(":disabled")) return;
        event.preventDefault();
        if (distribute(event.clipboardData.getData("text/plain"), i)) {
          field.dispatchEvent(new Event("input", { bubbles: true }));
        }
      });

      input.addEventListener("input", event => {
        // Virtual keyboards and autofill can insert text without keydown.
        if (event.data === ".") {
          input.value = previousValues[i];
          if (isOctet(input.value)) octets[i + 1]?.focus();
          return;
        }
        const text = event.data?.includes(".") ? event.data : input.value;
        if (text.includes(".") && distribute(text, i)) return;
        if (!/^\d{0,3}$/.test(input.value)) {
          input.value = previousValues[i];
          return;
        }
        sync();
        if (input.value.length === 3 && isOctet(input.value)) octets[i + 1]?.focus();
      });

      input.addEventListener("keydown", event => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
        const key = event.key;
        const atStart = input.selectionStart === 0 && input.selectionEnd === 0;
        const atEnd = input.selectionStart === input.value.length;
        if (key === ".") {
          event.preventDefault();
          if (isOctet(input.value)) octets[i + 1]?.focus();
        } else if (!event.shiftKey && i > 0 && ((key === "Backspace" && !input.value) ||
                   (key === "ArrowLeft" && atStart))) {
          event.preventDefault();
          const previous = octets[i - 1];
          previous.focus();
          previous.setSelectionRange(previous.value.length, previous.value.length);
        } else if (!event.shiftKey && key === "ArrowRight" && atEnd && i < 3) {
          event.preventDefault();
          octets[i + 1].focus();
          octets[i + 1].setSelectionRange(0, 0);
        } else if (key.length === 1 && /\D/.test(key)) {
          event.preventDefault();
        }
      });

      // Moving between octets is still one edit.
      input.addEventListener("change", event => event.stopPropagation());
      input.addEventListener("blur", event => {
        input.value = normalize(input.value);
        previousValues[i] = input.value;
        if (field.contains(event.relatedTarget)) return;
        const current = values().join(".");
        if (current !== committed) {
          committed = current;
          field.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
    });

    original.replaceWith(field);
    setValue(original.value);
    const defaults = original.value === original.defaultValue ? values() : address(original.defaultValue);
    octets.forEach((input, i) => { input.defaultValue = defaults[i] || ""; });
    resetFields.set(hidden, () => {
      octets.forEach(input => { input.value = input.defaultValue; });
      committed = values().join(".");
      sync();
    });
    if (original.autofocus) field.focus();
  }

  function initialize() {
    // Let the cascade handle user overrides without measuring every DOM node.
    const style = document.createElement("style");
    if (nonce) style.nonce = nonce;
    style.textContent = `
      .ipv4-input { width: 35px; text-align: center; }
      .ipv4-container { display: inline-flex; align-items: center; width: fit-content; vertical-align: middle; }
      .ipv4-container span { margin: 0 5px; }
      .ipv4-input.error { background-color: #ffcccc; }
    `;
    document.head.prepend(style);

    document.querySelectorAll(selector).forEach(createIPv4Input);
    const observer = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE || !node.isConnected) continue;
          if (node.matches(selector)) createIPv4Input(node);
          else node.querySelectorAll(selector).forEach(createIPv4Input);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    // A reset is cancelable and fields can belong to a form outside their subtree.
    window.addEventListener("reset", event => {
      if (event.defaultPrevented || !(event.target instanceof HTMLFormElement)) return;
      // A control named "elements" shadows form.elements.
      const controls = Reflect.get(HTMLFormElement.prototype, "elements", event.target);
      for (const input of controls) resetFields.get(input)?.();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
