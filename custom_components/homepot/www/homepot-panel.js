// node_modules/@lit/reactive-element/css-tag.js
var e = globalThis, t = e.ShadowRoot && (e.ShadyCSS === void 0 || e.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, n = Symbol(), r = /* @__PURE__ */ new WeakMap(), i = class {
	constructor(e, t, r) {
		if (this._$cssResult$ = !0, r !== n) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = e, this.t = t;
	}
	get styleSheet() {
		let e = this.o, n = this.t;
		if (t && e === void 0) {
			let t = n !== void 0 && n.length === 1;
			t && (e = r.get(n)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), t && r.set(n, e));
		}
		return e;
	}
	toString() {
		return this.cssText;
	}
}, a = (e) => new i(typeof e == "string" ? e : e + "", void 0, n), o = (e, ...t) => new i(e.length === 1 ? e[0] : t.reduce((t, n, r) => t + ((e) => {
	if (!0 === e._$cssResult$) return e.cssText;
	if (typeof e == "number") return e;
	throw Error("Value passed to 'css' function must be a 'css' function result: " + e + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
})(n) + e[r + 1], e[0]), e, n), s = (n, r) => {
	if (t) n.adoptedStyleSheets = r.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
	else for (let t of r) {
		let r = document.createElement("style"), i = e.litNonce;
		i !== void 0 && r.setAttribute("nonce", i), r.textContent = t.cssText, n.appendChild(r);
	}
}, c = t ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((e) => {
	let t = "";
	for (let n of e.cssRules) t += n.cssText;
	return a(t);
})(e) : e, { is: l, defineProperty: u, getOwnPropertyDescriptor: d, getOwnPropertyNames: ee, getOwnPropertySymbols: te, getPrototypeOf: ne } = Object, f = globalThis, re = f.trustedTypes, ie = re ? re.emptyScript : "", ae = f.reactiveElementPolyfillSupport, p = (e, t) => e, oe = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? ie : null;
				break;
			case Object:
			case Array: e = e == null ? e : JSON.stringify(e);
		}
		return e;
	},
	fromAttribute(e, t) {
		let n = e;
		switch (t) {
			case Boolean:
				n = e !== null;
				break;
			case Number:
				n = e === null ? null : Number(e);
				break;
			case Object:
			case Array: try {
				n = JSON.parse(e);
			} catch {
				n = null;
			}
		}
		return n;
	}
}, se = (e, t) => !l(e, t), ce = {
	attribute: !0,
	type: String,
	converter: oe,
	reflect: !1,
	useDefault: !1,
	hasChanged: se
};
Symbol.metadata ??= Symbol("metadata"), f.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var m = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = ce) {
		if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol(), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && u(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = d(this.prototype, e) ?? {
			get() {
				return this[t];
			},
			set(e) {
				this[t] = e;
			}
		};
		return {
			get: r,
			set(t) {
				let a = r?.call(this);
				i?.call(this, t), this.requestUpdate(e, a, n);
			},
			configurable: !0,
			enumerable: !0
		};
	}
	static getPropertyOptions(e) {
		return this.elementProperties.get(e) ?? ce;
	}
	static _$Ei() {
		if (this.hasOwnProperty(p("elementProperties"))) return;
		let e = ne(this);
		e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(p("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(p("properties"))) {
			let e = this.properties, t = [...ee(e), ...te(e)];
			for (let n of t) this.createProperty(n, e[n]);
		}
		let e = this[Symbol.metadata];
		if (e !== null) {
			let t = litPropertyMetadata.get(e);
			if (t !== void 0) for (let [e, n] of t) this.elementProperties.set(e, n);
		}
		this._$Eh = /* @__PURE__ */ new Map();
		for (let [e, t] of this.elementProperties) {
			let n = this._$Eu(e, t);
			n !== void 0 && this._$Eh.set(n, e);
		}
		this.elementStyles = this.finalizeStyles(this.styles);
	}
	static finalizeStyles(e) {
		let t = [];
		if (Array.isArray(e)) {
			let n = new Set(e.flat(1 / 0).reverse());
			for (let e of n) t.unshift(c(e));
		} else e !== void 0 && t.push(c(e));
		return t;
	}
	static _$Eu(e, t) {
		let n = t.attribute;
		return !1 === n ? void 0 : typeof n == "string" ? n : typeof e == "string" ? e.toLowerCase() : void 0;
	}
	constructor() {
		super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
	}
	_$Ev() {
		this._$ES = new Promise((e) => this.enableUpdating = e), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((e) => e(this));
	}
	addController(e) {
		(this._$EO ??= /* @__PURE__ */ new Set()).add(e), this.renderRoot !== void 0 && this.isConnected && e.hostConnected?.();
	}
	removeController(e) {
		this._$EO?.delete(e);
	}
	_$E_() {
		let e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
		for (let n of t.keys()) this.hasOwnProperty(n) && (e.set(n, this[n]), delete this[n]);
		e.size > 0 && (this._$Ep = e);
	}
	createRenderRoot() {
		let e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
		return s(e, this.constructor.elementStyles), e;
	}
	connectedCallback() {
		this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
	}
	enableUpdating(e) {}
	disconnectedCallback() {
		this._$EO?.forEach((e) => e.hostDisconnected?.());
	}
	attributeChangedCallback(e, t, n) {
		this._$AK(e, n);
	}
	_$ET(e, t) {
		let n = this.constructor.elementProperties.get(e), r = this.constructor._$Eu(e, n);
		if (r !== void 0 && !0 === n.reflect) {
			let i = (n.converter?.toAttribute === void 0 ? oe : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? oe : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? se)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
			this.C(e, t, n);
		}
		!1 === this.isUpdatePending && (this._$ES = this._$EP());
	}
	C(e, t, { useDefault: n, reflect: r, wrapped: i }, a) {
		n && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), !0 !== i || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || n || (t = void 0), this._$AL.set(e, t)), !0 === r && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
	}
	async _$EP() {
		this.isUpdatePending = !0;
		try {
			await this._$ES;
		} catch (e) {
			Promise.reject(e);
		}
		let e = this.scheduleUpdate();
		return e != null && await e, !this.isUpdatePending;
	}
	scheduleUpdate() {
		return this.performUpdate();
	}
	performUpdate() {
		if (!this.isUpdatePending) return;
		if (!this.hasUpdated) {
			if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
				for (let [e, t] of this._$Ep) this[e] = t;
				this._$Ep = void 0;
			}
			let e = this.constructor.elementProperties;
			if (e.size > 0) for (let [t, n] of e) {
				let { wrapped: e } = n, r = this[t];
				!0 !== e || this._$AL.has(t) || r === void 0 || this.C(t, void 0, n, r);
			}
		}
		let e = !1, t = this._$AL;
		try {
			e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((e) => e.hostUpdate?.()), this.update(t)) : this._$EM();
		} catch (t) {
			throw e = !1, this._$EM(), t;
		}
		e && this._$AE(t);
	}
	willUpdate(e) {}
	_$AE(e) {
		this._$EO?.forEach((e) => e.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e);
	}
	_$EM() {
		this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
	}
	get updateComplete() {
		return this.getUpdateComplete();
	}
	getUpdateComplete() {
		return this._$ES;
	}
	shouldUpdate(e) {
		return !0;
	}
	update(e) {
		this._$Eq &&= this._$Eq.forEach((e) => this._$ET(e, this[e])), this._$EM();
	}
	updated(e) {}
	firstUpdated(e) {}
};
m.elementStyles = [], m.shadowRootOptions = { mode: "open" }, m[p("elementProperties")] = /* @__PURE__ */ new Map(), m[p("finalized")] = /* @__PURE__ */ new Map(), ae?.({ ReactiveElement: m }), (f.reactiveElementVersions ??= []).push("2.1.2");
// node_modules/lit-html/lit-html.js
var le = globalThis, ue = (e) => e, de = le.trustedTypes, fe = de ? de.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, pe = "$lit$", h = `lit$${Math.random().toFixed(9).slice(2)}$`, me = "?" + h, he = `<${me}>`, g = document, _ = () => g.createComment(""), v = (e) => e === null || typeof e != "object" && typeof e != "function", ge = Array.isArray, _e = (e) => ge(e) || typeof e?.[Symbol.iterator] == "function", ve = "[ 	\n\f\r]", y = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, ye = /-->/g, be = />/g, b = RegExp(`>|${ve}(?:([^\\s"'>=/]+)(${ve}*=${ve}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), xe = /'/g, Se = /"/g, Ce = /^(?:script|style|textarea|title)$/i, we = (e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}), x = we(1), S = we(2), C = Symbol.for("lit-noChange"), w = Symbol.for("lit-nothing"), Te = /* @__PURE__ */ new WeakMap(), T = g.createTreeWalker(g, 129);
function Ee(e, t) {
	if (!ge(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return fe === void 0 ? t : fe.createHTML(t);
}
var De = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = y;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === y ? c[1] === "!--" ? o = ye : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = b) : (Ce.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = b) : o = be : o === b ? c[0] === ">" ? (o = i ?? y, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? b : c[3] === "\"" ? Se : xe) : o === Se || o === xe ? o = b : o === ye || o === be ? o = y : (o = b, i = void 0);
		let d = o === b && e[t + 1].startsWith("/>") ? " " : "";
		a += o === y ? n + he : l >= 0 ? (r.push(s), n.slice(0, l) + pe + n.slice(l) + h + d) : n + h + (l === -2 ? t : d);
	}
	return [Ee(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, Oe = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = De(t, n);
		if (this.el = e.createElement(l, r), T.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = T.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(pe)) {
					let t = u[o++], n = i.getAttribute(e).split(h), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? Me : r[1] === "?" ? Ne : r[1] === "@" ? Pe : je
					}), i.removeAttribute(e);
				} else e.startsWith(h) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (Ce.test(i.tagName)) {
					let e = i.textContent.split(h), t = e.length - 1;
					if (t > 0) {
						i.textContent = de ? de.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], _()), T.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], _());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === me) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(h, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += h.length - 1;
				}
			}
			a++;
		}
	}
	static createElement(e, t) {
		let n = g.createElement("template");
		return n.innerHTML = e, n;
	}
};
function E(e, t, n = e, r) {
	if (t === C) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = v(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = E(e, i._$AS(e, t.values), i, r)), t;
}
var ke = class {
	constructor(e, t) {
		this._$AV = [], this._$AN = void 0, this._$AD = e, this._$AM = t;
	}
	get parentNode() {
		return this._$AM.parentNode;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	u(e) {
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? g).importNode(t, !0);
		T.currentNode = r;
		let i = T.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new Ae(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new Fe(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = T.nextNode(), a++);
		}
		return T.currentNode = g, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, Ae = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = w, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
	}
	get parentNode() {
		let e = this._$AA.parentNode, t = this._$AM;
		return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
	}
	get startNode() {
		return this._$AA;
	}
	get endNode() {
		return this._$AB;
	}
	_$AI(e, t = this) {
		e = E(this, e, t), v(e) ? e === w || e == null || e === "" ? (this._$AH !== w && this._$AR(), this._$AH = w) : e !== this._$AH && e !== C && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? _e(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== w && v(this._$AH) ? this._$AA.nextSibling.data = e : this.T(g.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = Oe.createElement(Ee(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new ke(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = Te.get(e.strings);
		return t === void 0 && Te.set(e.strings, t = new Oe(e)), t;
	}
	k(t) {
		ge(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(_()), this.O(_()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = ue(e).nextSibling;
			ue(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, je = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = w, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = w;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = E(this, e, t, 0), a = !v(e) || e !== this._$AH && e !== C, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = E(this, r[n + o], t, o), s === C && (s = this._$AH[o]), a ||= !v(s) || s !== this._$AH[o], s === w ? e = w : e !== w && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === w ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, Me = class extends je {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === w ? void 0 : e;
	}
}, Ne = class extends je {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== w);
	}
}, Pe = class extends je {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = E(this, e, t, 0) ?? w) === C) return;
		let n = this._$AH, r = e === w && n !== w || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== w && (n === w || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, Fe = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		E(this, e);
	}
};
(0, le.litHtmlPolyfillSupport)?.(Oe, Ae), (le.litHtmlVersions ??= []).push("3.3.3");
var Ie = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new Ae(t.insertBefore(_(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, Le = globalThis, D = class extends m {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = Ie(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return C;
	}
};
D._$litElement$ = !0, D.finalized = !0, Le.litElementHydrateSupport?.({ LitElement: D }), (0, Le.litElementPolyfillSupport)?.({ LitElement: D }), (Le.litElementVersions ??= []).push("4.2.2");
// node_modules/@lit/reactive-element/decorators/custom-element.js
var O = (e) => (t, n) => {
	n === void 0 ? customElements.define(e, t) : n.addInitializer(() => {
		customElements.define(e, t);
	});
}, Re = {
	attribute: !0,
	type: String,
	converter: oe,
	reflect: !1,
	hasChanged: se
}, ze = (e = Re, t, n) => {
	let { kind: r, metadata: i } = n, a = globalThis.litPropertyMetadata.get(i);
	if (a === void 0 && globalThis.litPropertyMetadata.set(i, a = /* @__PURE__ */ new Map()), r === "setter" && ((e = Object.create(e)).wrapped = !0), a.set(n.name, e), r === "accessor") {
		let { name: r } = n;
		return {
			set(n) {
				let i = t.get.call(this);
				t.set.call(this, n), this.requestUpdate(r, i, e, !0, n);
			},
			init(t) {
				return t !== void 0 && this.C(r, void 0, e, t), t;
			}
		};
	}
	if (r === "setter") {
		let { name: r } = n;
		return function(n) {
			let i = this[r];
			t.call(this, n), this.requestUpdate(r, i, e, !0, n);
		};
	}
	throw Error("Unsupported decorator location: " + r);
};
function k(e) {
	return (t, n) => typeof n == "object" ? ze(e, t, n) : ((e, t, n) => {
		let r = t.hasOwnProperty(n);
		return t.constructor.createProperty(n, e), r ? Object.getOwnPropertyDescriptor(t, n) : void 0;
	})(e, t, n);
}
// node_modules/@lit/reactive-element/decorators/state.js
function A(e) {
	return k({
		...e,
		state: !0,
		attribute: !1
	});
}
// src/define-guard.ts
var Be = customElements.define.bind(customElements);
customElements.define = function(e, t, n) {
	customElements.get(e) === void 0 && Be(e, t, n);
};
// src/router.ts
var j = "/homepot";
function Ve(e) {
	let t = e.split("?")[0] ?? "";
	(t === "/homepot" || t.startsWith("/homepot/")) && (t = t.slice(8));
	let n = t.split("/").filter((e) => e !== "");
	if (n.length === 0) return {
		screen: "overview",
		billId: null
	};
	let [r, i] = n;
	return r === "bills" ? i === void 0 ? {
		screen: "bills",
		billId: null
	} : i === "new" ? {
		screen: "bill-edit",
		billId: null
	} : {
		screen: "bill-edit",
		billId: i
	} : r === "calendar" && i === void 0 ? {
		screen: "calendar",
		billId: null
	} : r === "money" && i === void 0 ? {
		screen: "money",
		billId: null
	} : r === "settings" && i === void 0 ? {
		screen: "settings",
		billId: null
	} : r === "goals" && i === void 0 ? {
		screen: "goals",
		billId: null
	} : {
		screen: "not-found",
		billId: null
	};
}
function M(e, t) {
	switch (e) {
		case "overview": return `${j}/`;
		case "bills": return `${j}/bills`;
		case "bill-edit": return t ? `${j}/bills/${t}` : `${j}/bills/new`;
		case "calendar": return `${j}/calendar`;
		case "money": return `${j}/money`;
		case "settings": return `${j}/settings`;
		case "goals": return `${j}/goals`;
		case "not-found": return `${j}/`;
	}
}
function He(e) {
	return e.screen === "bill-edit" ? M("bills") : M("overview");
}
// src/api.ts
var N = class extends Error {
	constructor(e, t) {
		super(t), this.name = "HomePotApiError", this.code = e;
	}
}, Ue = [
	"not_loaded",
	"not_member",
	"forbidden",
	"not_found",
	"invalid",
	"conflict",
	"unauthorized"
];
function We(e) {
	if (e instanceof N) return e;
	let t = e;
	return new N(typeof t?.code == "string" && Ue.includes(t.code) ? t.code : "unknown", typeof t?.message == "string" && t.message !== "" ? t.message : "Something went wrong.");
}
var Ge = class {
	constructor(e) {
		this.hass = e;
	}
	async call(e, t = {}) {
		try {
			return await this.hass.callWS({
				type: e,
				...t
			});
		} catch (e) {
			throw We(e);
		}
	}
	sessionGet() {
		return this.call("homepot/session/get");
	}
	async subscribe(e) {
		return this.hass.connection.subscribeMessage((t) => e(t.changed), { type: "homepot/subscribe" });
	}
	roster() {
		return this.call("homepot/members/roster");
	}
	membersList() {
		return this.call("homepot/members/list");
	}
	candidates() {
		return this.call("homepot/members/candidates");
	}
	setActive(e, t) {
		return this.call("homepot/members/set_active", {
			ha_user_id: e,
			active: t
		});
	}
	eraseMember(e) {
		return this.call("homepot/members/erase", { member_id: e });
	}
	updateProfile(e) {
		return this.call("homepot/profile/update", e);
	}
	incomesList() {
		return this.call("homepot/incomes/list");
	}
	incomeCreate(e) {
		return this.call("homepot/incomes/create", e);
	}
	incomeUpdate(e, t, n) {
		return this.call("homepot/incomes/update", {
			income_id: e,
			revision: t,
			...n
		});
	}
	incomeEnd(e, t) {
		return this.call("homepot/incomes/end", {
			income_id: e,
			end_date: t
		});
	}
	incomeDelete(e) {
		return this.call("homepot/incomes/delete", { income_id: e });
	}
	billsList() {
		return this.call("homepot/bills/list");
	}
	billCreate(e) {
		return this.call("homepot/bills/create", e);
	}
	billUpdate(e, t, n) {
		return this.call("homepot/bills/update", {
			bill_id: e,
			revision: t,
			...n
		});
	}
	billEnd(e, t) {
		return this.call("homepot/bills/end", {
			bill_id: e,
			end_date: t
		});
	}
	billDelete(e) {
		return this.call("homepot/bills/delete", { bill_id: e });
	}
	previewSplit(e, t) {
		return this.call("homepot/bills/preview_split", {
			amount: e,
			split: t
		});
	}
	monthGet(e, t) {
		return this.call("homepot/month/get", e === void 0 ? {} : {
			year: e,
			month: t
		});
	}
	entryUpdate(e, t) {
		return this.call("homepot/entries/update", {
			entry_id: e,
			...t
		});
	}
	goalsList() {
		return this.call("homepot/goals/list");
	}
	goalCreate(e) {
		return this.call("homepot/goals/create", e);
	}
	goalUpdate(e, t, n) {
		return this.call("homepot/goals/update", {
			goal_id: e,
			revision: t,
			...n
		});
	}
	goalArchive(e) {
		return this.call("homepot/goals/archive", { goal_id: e });
	}
	goalDelete(e) {
		return this.call("homepot/goals/delete", { goal_id: e });
	}
	contributionAdd(e, t, n, r) {
		return this.call("homepot/goals/contributions/add", {
			goal_id: e,
			amount: t,
			...n === void 0 ? {} : { date: n },
			...r === void 0 ? {} : { note: r }
		});
	}
	contributionDelete(e) {
		return this.call("homepot/goals/contributions/delete", { contribution_id: e });
	}
	summaryHousehold() {
		return this.call("homepot/summary/household");
	}
	summaryMe() {
		return this.call("homepot/summary/me");
	}
	summaryTrends() {
		return this.call("homepot/summary/trends");
	}
	settingsGet() {
		return this.call("homepot/settings/get");
	}
	settingsUpdate(e) {
		return this.call("homepot/settings/update", { publish_sensors: e });
	}
	notifyTargets() {
		return this.call("homepot/notify/targets");
	}
	settingsEraseAll() {
		return this.call("homepot/settings/erase_all");
	}
};
// src/store.ts
function Ke() {
	let e = /* @__PURE__ */ new Date();
	return {
		year: e.getFullYear(),
		month: e.getMonth() + 1
	};
}
var qe = class {
	constructor(e) {
		this.state = {
			session: null,
			roster: [],
			bills: [],
			incomes: [],
			entries: [],
			goals: [],
			contributions: [],
			pot: null,
			me: null,
			trends: [],
			month: Ke(),
			loading: !0,
			error: null
		}, this.listeners = [], this.unsubscribe = null, this.loadSeq = 0, this.api = new Ge(e);
	}
	async init() {
		this.unsubscribe = await this.api.subscribe((e) => {
			this.refresh(e);
		}), await this.refresh("all");
	}
	dispose() {
		this.unsubscribe?.(), this.unsubscribe = null, this.listeners = [];
	}
	subscribe(e) {
		return this.listeners.push(e), () => {
			this.listeners = this.listeners.filter((t) => t !== e);
		};
	}
	emit() {
		let e = this.state;
		for (let t of [...this.listeners]) t(e);
	}
	setError(e) {
		this.patch({ error: e });
	}
	patch(e) {
		this.state = {
			...this.state,
			...e
		}, this.emit();
	}
	async refresh(e) {
		let t = ++this.loadSeq;
		this.patch({
			loading: !0,
			error: null
		});
		try {
			let [n, r, i, a] = await Promise.all([
				this.api.sessionGet(),
				this.degraded(() => this.api.summaryHousehold(), null),
				this.degraded(() => this.api.summaryMe(), null),
				this.degraded(() => this.api.summaryTrends(), { months: [] })
			]);
			if (t !== this.loadSeq) return;
			let o = {
				session: n,
				pot: r,
				me: i,
				trends: a.months
			}, s = e === "all" || e === "members" || e === "bills" || e === "goals", c = e === "all" || e === "bills", l = e === "all" || e === "bills" || e === "entries" || e === "incomes", u = e === "all" || e === "goals";
			if (s || c) {
				let e = await this.degraded(() => this.api.roster(), { members: [] });
				if (t !== this.loadSeq) return;
				if (o.roster = e.members, c) {
					let e = await this.degraded(() => this.api.billsList(), { bills: [] });
					if (t !== this.loadSeq) return;
					o.bills = e.bills;
				}
			}
			if (e === "all" || e === "incomes") {
				let e = await this.degraded(() => this.api.incomesList(), { incomes: [] });
				if (t !== this.loadSeq) return;
				o.incomes = e.incomes;
			}
			if (l) {
				let e = await this.degraded(() => this.api.monthGet(this.state.month.year, this.state.month.month), {
					year: this.state.month.year,
					month: this.state.month.month,
					entries: []
				});
				if (t !== this.loadSeq) return;
				o.entries = e.entries;
			}
			if (u) {
				let e = await this.degraded(() => this.api.goalsList(), {
					goals: [],
					contributions: []
				});
				if (t !== this.loadSeq) return;
				o.goals = e.goals, o.contributions = e.contributions;
			}
			this.patch({
				...o,
				loading: !1
			});
		} catch (e) {
			if (t !== this.loadSeq) return;
			this.patch({
				loading: !1,
				error: e instanceof Error ? e.message : "Something went wrong."
			});
		}
	}
	async degraded(e, t) {
		try {
			return await e();
		} catch (e) {
			if (e instanceof N && (e.code === "not_member" || e.code === "forbidden")) return t;
			throw e;
		}
	}
	async setMonth(e, t) {
		this.patch({ month: {
			year: e,
			month: t
		} });
		let n = ++this.loadSeq;
		try {
			let r = await this.api.monthGet(e, t);
			n === this.loadSeq && this.patch({ entries: r.entries });
		} catch (e) {
			n === this.loadSeq && this.patch({ error: e instanceof Error ? e.message : "Something went wrong." });
		}
	}
	refreshForScreen(e) {
		switch (e) {
			case "overview": return this.patch({ month: Ke() }), this.refresh("all");
			case "bills":
			case "bill-edit": return this.refresh("bills");
			case "calendar": return this.refresh("all");
			case "money": return this.refresh("incomes");
			case "goals": return this.refresh("goals");
			case "settings": return this.refresh("members");
			default: return this.refresh("all");
		}
	}
	memberName(e) {
		return this.state.roster.find((t) => t.id === e)?.display_name ?? "Former member";
	}
	memberColour(e) {
		return this.state.roster.find((t) => t.id === e)?.colour ?? "#888888";
	}
}, P = {
	glaze: "#2A7D99",
	teal: "#2A9D8F",
	honey: "#C77F1A",
	berry: "#B4436C",
	plum: "#7C69B0",
	moss: "#6F8F3F"
}, Je = [
	P.glaze,
	P.teal,
	P.honey,
	P.berry,
	P.plum,
	P.moss
];
function F(e) {
	let t = 0x811c9dc5;
	for (let n of e.toLowerCase()) t ^= n.codePointAt(0), t = Math.imul(t, 16777619);
	return Je[Math.abs(t) % Je.length] ?? P.glaze;
}
// src/dates.ts
function I() {
	let e = /* @__PURE__ */ new Date(), t = String(e.getMonth() + 1).padStart(2, "0"), n = String(e.getDate()).padStart(2, "0");
	return `${e.getFullYear()}-${t}-${n}`;
}
function Ye(e) {
	let t = /* @__PURE__ */ new Date();
	t.setDate(t.getDate() + e);
	let n = String(t.getMonth() + 1).padStart(2, "0"), r = String(t.getDate()).padStart(2, "0");
	return `${t.getFullYear()}-${n}-${r}`;
}
var Xe = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec"
];
function Ze(e, t) {
	return `${Xe[t - 1]} ${e}`;
}
// src/types.ts
var Qe = [
	{
		name: "weekly",
		label: "Weekly",
		perYear: 52
	},
	{
		name: "fortnightly",
		label: "Fortnightly",
		perYear: 26
	},
	{
		name: "every_4_weeks",
		label: "Every 4 weeks",
		perYear: 13
	},
	{
		name: "monthly",
		label: "Monthly",
		perYear: 12
	},
	{
		name: "quarterly",
		label: "Quarterly",
		perYear: 4
	},
	{
		name: "annual",
		label: "Annual",
		perYear: 1
	}
];
// src/money.ts
function $e(e) {
	if (e === null) return 0;
	let t = Qe.find((t) => t.name === e);
	return t ? t.perYear : 0;
}
function et(e) {
	let t = e.trim().replace(/^[£$€]\s*/, "").replace(/ /g, ",");
	if (!/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t) && !/^\d+(\.\d{1,2})?$/.test(t)) return null;
	let [n, r = ""] = t.replace(/,/g, "").split("."), i = Number(n) * 100 + Number(r.padEnd(2, "0"));
	return Number.isSafeInteger(i) ? i : null;
}
function tt(e) {
	let t = e < 0 ? "-" : "", n = Math.abs(Math.trunc(e));
	return `${t}${Math.floor(n / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${(n % 100).toString().padStart(2, "0")}`;
}
function L(e) {
	return `${e < 0 ? "-" : ""}£${tt(Math.abs(Math.trunc(e)))}`;
}
function nt(e, t) {
	if (t <= 0) throw RangeError("denominator must be positive");
	let n = Math.floor(e / t);
	return (e - n * t) * 2 >= t ? n + 1 : n;
}
function rt(e, t) {
	return e * $e(t);
}
function it(e, t) {
	return t === null ? null : nt(rt(e, t), 12);
}
function at(e, t) {
	if (e === null || t === null) return "";
	let n = it(e, t), r = rt(e, t);
	return n === null ? "" : `≈ ${L(n)}/month · ${L(r)}/year`;
}
// src/charts/geometry.ts
function ot(e, t, n, r) {
	let i = r * Math.PI / 180;
	return {
		x: e + n * Math.sin(i),
		y: t - n * Math.cos(i)
	};
}
function st(e, t, n, r, i) {
	let a = i - r;
	if (a >= 360) return null;
	let o = ot(e, t, n, r), s = ot(e, t, n, i), c = +(a > 180);
	return `M ${R(o.x)} ${R(o.y)} A ${n} ${n} 0 ${c} 1 ${R(s.x)} ${R(s.y)}`;
}
function R(e) {
	return Math.round(e * 100) / 100;
}
function ct(e) {
	let t = e.reduce((e, t) => e + Math.max(0, t), 0);
	if (t <= 0) return null;
	let n = 0;
	return e.filter((e) => e > 0).map((e) => {
		let r = e / t, i = n;
		return n += r * 360, {
			fraction: r,
			startDeg: i,
			endDeg: n
		};
	});
}
function lt(e, t) {
	let n = e.filter((e) => e.total > 0), r = n.reduce((e, t) => e + t.total, 0);
	if (r <= 0 || n.length === 0) return [];
	let i = [], a = t.y + t.height;
	for (let e of n) {
		let n = e.total / r * t.height;
		a -= n, i.push({
			y: a,
			height: n,
			total: e.total
		});
	}
	return i;
}
function ut(e, t, n) {
	if (e.length === 0) return [];
	let r = Math.max(1, ...e.map((e) => t.reduce((t, n) => t + (e.by_category[n] ?? 0), 0))), i = n.width / e.length, a = i * .7;
	return e.map((e, o) => {
		let s = n.x + o * i + (i - a) / 2, c = n.y + n.height, l = [];
		for (let i of t) {
			let t = e.by_category[i] ?? 0;
			if (t <= 0) continue;
			let a = t / r * n.height;
			c -= a, l.push({
				category: i,
				y: c,
				height: a,
				value: t
			});
		}
		return {
			x: s,
			width: a,
			segments: l
		};
	});
}
function dt(e, t) {
	if (e.length === 0) return [];
	let n = Math.max(1, ...e), r = t.height / e.length, i = r * .7;
	return e.map((e, a) => ({
		y: t.y + a * r + (r - i) / 2,
		height: i,
		width: Math.max(0, e) / n * t.width,
		value: e
	}));
}
function ft(e, t, n, r, i) {
	let a = (e + n) / 2;
	return [
		`M ${R(e)} ${R(t)}`,
		`C ${R(a)} ${R(t)}, ${R(a)} ${R(r)}, ${R(n)} ${R(r)}`,
		`L ${R(n)} ${R(r + i)}`,
		`C ${R(a)} ${R(r + i)}, ${R(a)} ${R(t + i)}, ${R(e)} ${R(t + i)}`,
		"Z"
	].join(" ");
}
function pt(e, t, n, r, i) {
	let a = t.filter((e) => e.value > 0), o = a.reduce((e, t) => e + t.value, 0), s = Math.max(0, a.length - 1) * i, c = (n.height - s) / Math.max(1, Math.max(e, o)), l = Math.max(0, e) * c, u = {
		y: n.y,
		height: l
	}, d = n.y, ee = [], te = 0, ne = [], f = n.x + r, re = n.x + n.width - r;
	for (let e of a) {
		let t = e.value * c, r = e.value * c;
		ee.push({
			label: e.label,
			value: e.value,
			y: d,
			height: t
		}), ne.push({
			path: ft(f, n.y + te, re, d, r),
			value: e.value
		}), te += r, d += t + i;
	}
	return {
		left: u,
		rights: ee,
		ribbons: ne
	};
}
function mt(e, t, n, r, i) {
	let a = Math.max(1, Math.round(r)), o = Math.max(t, e + n * a, 1), s = [];
	for (let t = 0; t <= a; t += 1) {
		let r = e + n * t;
		s.push({
			x: i.x + t / a * i.width,
			y: i.y + i.height * (1 - Math.min(r, o) / o)
		});
	}
	return {
		points: s,
		targetY: i.y + i.height * (1 - t / o)
	};
}
function ht(e) {
	return e.map((e) => `${R(e.x)},${R(e.y)}`).join(" ");
}
// \0@oxc-project+runtime@0.161.0/helpers/esm/decorate.js
function z(e, t, n, r) {
	var i = arguments.length, a = i < 3 ? t : r === null ? r = Object.getOwnPropertyDescriptor(t, n) : r, o;
	if (typeof Reflect == "object" && typeof Reflect.decorate == "function") a = Reflect.decorate(e, t, n, r);
	else for (var s = e.length - 1; s >= 0; s--) (o = e[s]) && (a = (i < 3 ? o(a) : i > 3 ? o(t, n, a) : o(t, n)) || a);
	return i > 3 && a && Object.defineProperty(t, n, a), a;
}
// src/charts/charts.ts
var B = o`
  :host {
    display: block;
  }
  svg {
    display: block;
    width: 100%;
    height: auto;
  }
  text {
    fill: var(--primary-text-color);
    font-family: inherit;
    font-variant-numeric: tabular-nums;
  }
`, gt = class extends D {
	constructor(...e) {
		super(...e), this.categories = [], this.values = [];
	}
	static {
		this.styles = B;
	}
	render() {
		let e = this.categories.map((e, t) => ({
			category: e,
			value: Math.max(0, this.values[t] ?? 0)
		})).filter((e) => e.value > 0), t = ct(e.map((e) => e.value)), n = e.reduce((e, t) => e + t.value, 0), r = [];
		t?.forEach((t, n) => {
			let i = e[n];
			i !== void 0 && r.push({
				segment: t,
				row: i
			});
		});
		let i = n > 0 ? `Donut chart: ${e.length} categories totalling ${L(n)}.` : "Donut chart: nothing to show.";
		return x`
      <svg viewBox="0 0 120 120" role="img" aria-label=${i}>
        <title>${i}</title>
        ${t === null ? S`<circle
                cx="60"
                cy="60"
                r="44"
                fill="none"
                stroke="var(--divider-color)"
                stroke-width="16"
              ></circle>` : r.map(({ segment: e, row: t }) => {
			let n = e.endDeg - e.startDeg, r = this.colorFor(t.category);
			return n >= 360 ? S`<circle
                      cx="60"
                      cy="60"
                      r="44"
                      fill="none"
                      stroke=${r}
                      stroke-width="16"
                    >
                      <title>${this.segmentTitle(t)}</title>
                    </circle>` : S`<path
                      d=${st(60, 60, 44, e.startDeg, e.endDeg) ?? ""}
                      fill="none"
                      stroke=${r}
                      stroke-width="16"
                    >
                      <title>${this.segmentTitle(t)}</title>
                    </path>`;
		})}
      </svg>
    `;
	}
	colorFor(e) {
		return F(e);
	}
	segmentTitle(e) {
		return `${e.category}: ${L(e.value)}`;
	}
};
z([k({ type: Array })], gt.prototype, "categories", void 0), z([k({ type: Array })], gt.prototype, "values", void 0), gt = z([O("hp-donut")], gt);
var _t = class extends D {
	constructor(...e) {
		super(...e), this.months = [], this.categories = [];
	}
	static {
		this.styles = B;
	}
	render() {
		let e = ut(this.months, this.categories, {
			x: 8,
			y: 8,
			width: 344,
			height: 148
		}), t = `Stacked bar chart: bill totals per category for ${this.months.length} months.`;
		return x`
      <svg viewBox="0 0 360 190" role="img" aria-label=${t}>
        <title>${t}</title>
        <line
          x1="8"
          y1="156"
          x2="352"
          y2="156"
          stroke="var(--divider-color)"
          stroke-width="1"
        ></line>
        ${e.map((e, t) => {
			let n = this.months[t], r = n?.total ?? 0, i = this.categories.map((e) => ({
				category: e,
				value: n?.by_category[e] ?? 0
			})).filter((e) => e.value > 0).map((e) => `${e.category} ${L(e.value)}`).join(", ");
			return S`
            <g>
              <title>
                ${n ? Ze(n.year, n.month) : ""}:
                ${L(r)}${i === "" ? "" : ` (${i})`}
              </title>
              ${e.segments.map((t) => S`<rect
                    x=${e.x}
                    y=${t.y}
                    width=${e.width}
                    height=${t.height}
                    fill=${F(t.category)}
                  ></rect>`)}
              <text x=${e.x + e.width / 2} y="172" text-anchor="middle" font-size="9">
                ${n ? Ze(n.year, n.month).slice(0, 3) : ""}
              </text>
            </g>
          `;
		})}
      </svg>
    `;
	}
};
z([k({ type: Array })], _t.prototype, "months", void 0), z([k({ type: Array })], _t.prototype, "categories", void 0), _t = z([O("hp-stacked-bars")], _t);
var vt = class extends D {
	constructor(...e) {
		super(...e), this.rows = [];
	}
	static {
		this.styles = B;
	}
	render() {
		let e = Math.max(1, this.rows.length) * 36 + 8, t = dt(this.rows.map((e) => e.value), {
			x: 100,
			y: 4,
			width: 140,
			height: e - 8
		}), n = [];
		t.forEach((e, t) => {
			let r = this.rows[t];
			r !== void 0 && n.push({
				bar: e,
				row: r
			});
		});
		let r = `Bar chart: ${this.rows.length} members' shares.`;
		return x`
      <svg viewBox=${`0 0 320 ${e}`} role="img" aria-label=${r}>
        <title>${r}</title>
        ${n.map(({ bar: e, row: t }) => S`
            <g>
              <title>${t.label}: ${L(e.value)}</title>
              <text x="92" y=${e.y + e.height / 2 + 4} text-anchor="end" font-size="11">
                ${t.label}
              </text>
              <rect
                x="100"
                y=${e.y}
                width=${Math.max(e.width, e.value > 0 ? 2 : 0)}
                height=${e.height}
                rx="3"
                fill=${t.colour}
              ></rect>
              <text x="248" y=${e.y + e.height / 2 + 4} font-size="11">
                ${L(e.value)}
              </text>
            </g>
          `)}
      </svg>
    `;
	}
};
z([k({ type: Array })], vt.prototype, "rows", void 0), vt = z([O("hp-member-bars")], vt);
var yt = class extends D {
	constructor(...e) {
		super(...e), this.income = 0, this.outflows = [];
	}
	static {
		this.styles = B;
	}
	render() {
		let e = pt(this.income, this.outflows.map((e) => ({
			label: e.label,
			value: e.value
		})), {
			x: 96,
			y: 20,
			width: 268,
			height: 180
		}, 12, 10), t = this.income > 0 || e.rights.length > 0 ? `Sankey chart: ${L(this.income)} of income into ${e.rights.length} destinations.` : "Sankey chart: nothing flowing this month.";
		return x`
      <svg viewBox="0 0 560 220" role="img" aria-label=${t}>
        <title>${t}</title>
        ${e.ribbons.map((e, t) => S`<path
              d=${e.path}
              fill=${this.outflows[t]?.colour ?? P.glaze}
              opacity="0.45"
            >
              <title>${this.outflows[t]?.label ?? ""}: ${L(e.value)}</title>
            </path>`)}
        <rect
          x="96"
          y=${e.left.y}
          width="12"
          height=${Math.max(e.left.height, this.income > 0 ? 2 : 0)}
          rx="3"
          fill=${P.glaze}
        >
          <title>Income: ${L(this.income)} per month</title>
        </rect>
        <text
          x="88"
          y=${e.left.y + e.left.height / 2 + 4}
          text-anchor="end"
          font-size="12"
        >
          Income
        </text>
        ${e.rights.map((e, t) => S`<g>
              <rect
                x="364"
                y=${e.y}
                width="12"
                height=${Math.max(e.height, 2)}
                rx="3"
                fill=${this.outflows[t]?.colour ?? P.glaze}
              >
                <title>${e.label}: ${L(e.value)}</title>
              </rect>
              <text x="384" y=${e.y + e.height / 2 + 4} font-size="12">
                ${e.label} ${L(e.value)}
              </text>
            </g>`)}
      </svg>
    `;
	}
};
z([k({ type: Number })], yt.prototype, "income", void 0), z([k({ type: Array })], yt.prototype, "outflows", void 0), yt = z([O("hp-sankey")], yt);
var V = class extends D {
	constructor(...e) {
		super(...e), this.fraction = 0, this.colour = P.teal, this.caption = "";
	}
	static {
		this.styles = B;
	}
	render() {
		let e = Math.min(1, Math.max(0, this.fraction)), t = `${Math.round(e * 100)}%`, n = this.caption === "" ? t : this.caption, r = `Progress ring: ${n}.`, i = e >= 1 ? null : st(60, 60, 48, 0, Math.max(e * 360, .01));
		return x`
      <svg viewBox="0 0 120 120" role="img" aria-label=${r}>
        <title>${r}</title>
        <circle
          cx="60"
          cy="60"
          r="48"
          fill="none"
          stroke="var(--divider-color)"
          stroke-width="10"
        ></circle>
        ${e >= 1 ? S`<circle
                cx="60"
                cy="60"
                r="48"
                fill="none"
                stroke=${this.colour}
                stroke-width="10"
              ></circle>` : S`<path
                d=${i ?? ""}
                fill="none"
                stroke=${this.colour}
                stroke-width="10"
                stroke-linecap="round"
              ></path>`}
        <text x="60" y="66" text-anchor="middle" font-size="20">${n}</text>
      </svg>
    `;
	}
};
z([k({ type: Number })], V.prototype, "fraction", void 0), z([k({ type: String })], V.prototype, "colour", void 0), z([k({ type: String })], V.prototype, "caption", void 0), V = z([O("hp-ring")], V);
var H = class extends D {
	constructor(...e) {
		super(...e), this.saved = 0, this.target = 0, this.monthly = 0, this.months = 1;
	}
	static {
		this.styles = B;
	}
	render() {
		let e = mt(this.saved, this.target, this.monthly, this.months, {
			x: 8,
			y: 8,
			width: 304,
			height: 88
		}), t = `Projection line: ${L(this.saved)} saved of ${L(this.target)} over ${this.months} months.`;
		return x`
      <svg viewBox="0 0 320 120" role="img" aria-label=${t}>
        <title>${t}</title>
        <line
          x1="8"
          y1=${e.targetY}
          x2="312"
          y2=${e.targetY}
          stroke=${P.berry}
          stroke-width="1.5"
          stroke-dasharray="5 4"
        ></line>
        <polyline
          points=${ht(e.points)}
          fill="none"
          stroke=${P.glaze}
          stroke-width="2.5"
          stroke-linejoin="round"
        ></polyline>
        <text
          x="312"
          y=${e.targetY - 5 < 10 ? e.targetY + 14 : e.targetY - 5}
          text-anchor="end"
          font-size="10"
        >
          Target ${L(this.target)}
        </text>
      </svg>
    `;
	}
};
z([k({ type: Number })], H.prototype, "saved", void 0), z([k({ type: Number })], H.prototype, "target", void 0), z([k({ type: Number })], H.prototype, "monthly", void 0), z([k({ type: Number })], H.prototype, "months", void 0), H = z([O("hp-projection")], H);
// src/forms.ts
function U(e, t, n) {
	let r = e?.querySelector(`#${t}`);
	r != null && (r.value = n);
}
// src/screens/bills.ts
var bt = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December"
], W = class extends D {
	constructor(...e) {
		super(...e), this.ctx = null, this.wide = !1, this.search = "", this.categoryFilter = "", this.memberFilter = "", this.unsubscribe = null, this.cleanupMedia = null;
	}
	static {
		this.styles = o`
    :host {
      display: block;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      margin-bottom: 16px;
    }
    .toolbar input[type="search"],
    .toolbar select {
      min-height: 44px;
      font: inherit;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      padding: 0 10px;
      box-sizing: border-box;
    }
    .toolbar input[type="search"] {
      flex: 1 1 160px;
      min-width: 0;
    }
    .month {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-left: auto;
    }
    .month button {
      min-width: 44px;
      min-height: 44px;
      font: inherit;
      font-size: 1.125rem;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      cursor: pointer;
    }
    .month span {
      min-width: 12ch;
      text-align: center;
      font-size: 0.9375rem;
    }
    h2 {
      font-size: 1rem;
      font-weight: 600;
      margin: 20px 0 8px;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    li.card {
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 12px;
      padding: 12px;
    }
    .row {
      display: flex;
      align-items: baseline;
      gap: 8px;
      flex-wrap: wrap;
    }
    .row .name {
      font-weight: 500;
      flex: 1;
      min-width: 0;
    }
    .row .amount {
      font-variant-numeric: tabular-nums;
    }
    .meta {
      font-size: 0.8125rem;
      opacity: 0.7;
      margin-top: 2px;
    }
    .share {
      font-size: 0.8125rem;
      margin-top: 4px;
      font-variant-numeric: tabular-nums;
    }
    .badge {
      display: inline-block;
      font-size: 0.75rem;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid currentColor;
    }
    .badge.review {
      color: var(--primary-color, #1f6f8b);
    }
    .empty {
      padding: 24px;
      text-align: center;
      opacity: 0.75;
      border: 1px dashed var(--divider-color);
      border-radius: 12px;
    }
    .add-fab {
      position: fixed;
      right: 16px;
      bottom: calc(88px + env(safe-area-inset-bottom, 0px));
      min-width: 56px;
      min-height: 56px;
      border-radius: 28px;
      font: inherit;
      font-size: 1.5rem;
      background: var(--primary-color, #1f6f8b);
      color: var(--text-primary-color, #fff);
      border: none;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      z-index: 15;
    }
    :host([wide]) .add-fab {
      display: none;
    }
    .add-wide {
      min-height: 44px;
      padding: 0 16px;
      font: inherit;
      border-radius: 8px;
      border: none;
      background: var(--primary-color, #1f6f8b);
      color: var(--text-primary-color, #fff);
      cursor: pointer;
    }
    :host(:not([wide])) .add-wide {
      display: none;
    }
    .banner {
      margin: 0 0 12px;
      padding: 10px 12px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--error-color, #b4436c) 15%, transparent);
      border: 1px solid var(--error-color, #b4436c);
      font-size: 0.875rem;
    }
    .glance {
      display: grid;
      gap: 16px;
      margin: 8px 0 16px;
    }
    @media (min-width: 900px) {
      .glance {
        grid-template-columns: 1fr 1fr;
        align-items: start;
      }
    }
    .glance section {
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 12px;
      padding: 12px;
    }
    .glance h3 {
      font-size: 0.9375rem;
      font-weight: 600;
      margin: 0 0 8px;
    }
    .glance hp-donut {
      max-width: 240px;
      margin: 0 auto;
    }
    .legend {
      list-style: none;
      margin: 12px 0 0;
      padding: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      font-size: 0.8125rem;
    }
    .legend .swatch {
      display: inline-block;
      width: 12px;
      height: 12px;
      border-radius: 3px;
      margin-right: 6px;
      vertical-align: -1px;
    }
    .glance details,
    .at-glance-details {
      margin: 8px 0 16px;
      font-size: 0.875rem;
    }
    .glance summary,
    .at-glance-details summary {
      cursor: pointer;
      min-height: 44px;
      line-height: 44px;
    }
    .glance table,
    .at-glance-details table {
      border-collapse: collapse;
      width: 100%;
      font-variant-numeric: tabular-nums;
    }
    .glance th,
    .glance td,
    .at-glance-details th,
    .at-glance-details td {
      text-align: left;
      padding: 6px 8px;
      border-bottom: 1px solid var(--divider-color);
    }
    .glance td.num,
    .glance th.num,
    .at-glance-details td.num,
    .at-glance-details th.num {
      text-align: right;
    }
    button:focus-visible,
    a:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 1px;
    }
    a {
      color: var(--primary-color, #1f6f8b);
    }
  `;
	}
	connectedCallback() {
		super.connectedCallback();
		let e = window.matchMedia("(min-width: 996px)"), t = () => {
			this.wide = e.matches;
		};
		this.wide = e.matches, e.addEventListener("change", t), this.cleanupMedia = () => e.removeEventListener("change", t);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.unsubscribe?.(), this.unsubscribe = null, this.cleanupMedia?.(), this.cleanupMedia = null;
	}
	willUpdate(e) {
		e.has("ctx") && this.ctx !== null && this.unsubscribe === null && (this.unsubscribe = this.ctx.store.subscribe(() => this.requestUpdate()));
	}
	updated() {
		U(this.shadowRoot, "category-filter", this.categoryFilter), U(this.shadowRoot, "member-filter", this.memberFilter);
	}
	matchesFilters(e, t, n) {
		let r = this.search.trim().toLowerCase();
		return !(r !== "" && !e.toLowerCase().includes(r) || this.categoryFilter !== "" && t !== this.categoryFilter || this.memberFilter !== "" && !n.includes(this.memberFilter));
	}
	shiftMonth(e) {
		let { year: t, month: n } = this.ctx?.store.state.month ?? {
			year: 0,
			month: 1
		}, r = t * 12 + (n - 1) + e, i = Math.floor(r / 12), a = r % 12 + 1;
		this.ctx?.store.setMonth(i, a);
	}
	renderBill(e) {
		let t = this.ctx;
		if (t === null) return x`<li></li>`;
		let n = e.one_off ? "one-off" : (e.frequency ?? "").replace(/_/g, " "), r = t.store.state.session?.member?.id ?? null, i = r === null ? void 0 : e.shares[r];
		return x`
      <li class="card">
        <div class="row">
          <span class="name">
            <a
              href=${`/homepot/bills/${e.id}`}
              @click=${(n) => {
			n.preventDefault(), t.navigate(`/homepot/bills/${e.id}`);
		}}
              >${e.name}</a
            >
          </span>
          <span class="amount">${L(e.amount)}</span>
          ${e.needs_review ? x`<span class="badge review">Needs review</span>` : null}
        </div>
        <div class="meta">
          ${e.category || "uncategorised"} · ${n}
          ${e.end_date ? ` · ends ${e.end_date}` : ""}
        </div>
        ${i === void 0 ? "" : x`<div class="share">Your share ${L(i)}</div>`}
      </li>
    `;
	}
	atGlance(e, t) {
		let n = this.ctx;
		if (n === null) return x``;
		let { entries: r, roster: i } = n.store.state, a = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
		for (let e of r) {
			let t = 0;
			for (let [n, r] of Object.entries(e.shares)) t += r, o.set(n, (o.get(n) ?? 0) + r);
			a.set(e.category, (a.get(e.category) ?? 0) + t);
		}
		if (a.size === 0) return x``;
		let s = [...a.entries()].sort((e, t) => t[1] - e[1] || e[0].localeCompare(t[0])), c = i.filter((e) => e.active).map((e) => ({
			label: e.display_name,
			value: o.get(e.id) ?? 0,
			colour: e.colour
		})), l = new Set(i.map((e) => e.id));
		for (let [e, t] of o) l.has(e) || c.push({
			label: "Former member",
			value: t,
			colour: "#888888"
		});
		return x`
      <h2>${bt[t - 1]} ${e} at a glance</h2>
      <div class="glance">
        <section aria-label="Spending by category">
          <h3>By category</h3>
          <hp-donut
            .categories=${s.map(([e]) => e)}
            .values=${s.map(([, e]) => e)}
          ></hp-donut>
          <ul class="legend">
            ${s.map(([e, t]) => x`<li>
                  <span class="swatch" style="background:${F(e)}"></span>
                  ${e} · ${L(t)}
                </li>`)}
          </ul>
        </section>
        <section aria-label="Share per member">
          <h3>Share per member</h3>
          <hp-member-bars .rows=${c}></hp-member-bars>
        </section>
      </div>
      <details class="at-glance-details">
        <summary>Table view</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col" class="num">Total</th>
            </tr>
          </thead>
          <tbody>
            ${s.map(([e, t]) => x`<tr>
                  <td>${e}</td>
                  <td class="num">${L(t)}</td>
                </tr>`)}
          </tbody>
        </table>
        <table>
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col" class="num">Share</th>
            </tr>
          </thead>
          <tbody>
            ${c.map((e) => x`<tr>
                  <td>${e.label}</td>
                  <td class="num">${L(e.value)}</td>
                </tr>`)}
          </tbody>
        </table>
      </details>
    `;
	}
	render() {
		let e = this.ctx;
		if (e === null) return x`<p>Loading…</p>`;
		let { store: t } = e, { state: n } = t, r = n.session;
		if (r !== null && r.member === null) return x`
        <div class="empty">
          <p>You are not a HomePot member yet.</p>
          <p>Ask an admin to turn you on in Settings → Members.</p>
        </div>
      `;
		if (r !== null && r.member !== null && !r.member.active) return x`<div class="empty"><p>HomePot is turned off for you.</p></div>`;
		let i = [...new Set(n.bills.map((e) => e.category).filter((e) => e !== ""))].sort(), a = n.bills.filter((e) => this.matchesFilters(e.name, e.category, e.split.participants)), { year: o, month: s } = n.month;
		return x`
      <div class="toolbar">
        <input
          type="search"
          placeholder="Search bills…"
          aria-label="Search bills"
          .value=${this.search}
          @input=${(e) => {
			this.search = e.target.value;
		}}
        />
        <select
          id="category-filter"
          aria-label="Filter by category"
          @change=${(e) => {
			this.categoryFilter = e.target.value;
		}}
        >
          <option value="">All categories</option>
          ${i.map((e) => x`<option value=${e}>${e}</option>`)}
        </select>
        <select
          id="member-filter"
          aria-label="Filter by member"
          @change=${(e) => {
			this.memberFilter = e.target.value;
		}}
        >
          <option value="">Everyone</option>
          ${n.roster.filter((e) => e.active).map((e) => x`<option value=${e.id}>${e.display_name}</option>`)}
        </select>
        <button class="add-wide" @click=${() => e.navigate("/homepot/bills/new")}>
          + Add bill
        </button>
        <div class="month" aria-label="Month">
          <button aria-label="Previous month" @click=${() => this.shiftMonth(-1)}>‹</button>
          <span>${bt[s - 1]} ${o}</span>
          <button aria-label="Next month" @click=${() => this.shiftMonth(1)}>›</button>
        </div>
      </div>

      ${n.error === null ? "" : x`<p class="banner" role="alert">
              ${n.error}
              <button @click=${() => void t.refresh("all")}>Retry</button>
            </p>`}
      ${n.loading ? x`<p role="status">Loading…</p>` : x`${this.atGlance(o, s)}

              <h2>Bills</h2>
              ${a.length === 0 ? x`<div class="empty">
                      <p>
                        ${n.bills.length === 0 ? "No bills yet." : "No bills match your filters."}
                      </p>
                    </div>` : x`<ul>
                      ${a.map((e) => this.renderBill(e))}
                    </ul>`}`}

      <button
        class="add-fab"
        aria-label="Add bill"
        @click=${() => e.navigate("/homepot/bills/new")}
      >
        +
      </button>
    `;
	}
};
z([k({ attribute: !1 })], W.prototype, "ctx", void 0), z([k({
	type: Boolean,
	reflect: !0
})], W.prototype, "wide", void 0), z([A()], W.prototype, "search", void 0), z([A()], W.prototype, "categoryFilter", void 0), z([A()], W.prototype, "memberFilter", void 0), W = z([O("screen-bills")], W);
// src/components/dialog.ts
var G = class extends D {
	constructor(...e) {
		super(...e), this.title = "", this.confirmLabel = "", this.open = !1, this.previouslyFocused = null;
	}
	static {
		this.styles = o`
    :host {
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      box-sizing: border-box;
    }
    /* A closed dialog must not cover the page: the host is fixed and
       full-screen, so hide it entirely unless open. */
    :host(:not([open])) {
      display: none;
    }
    .backdrop {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.45);
    }
    .paper {
      position: relative;
      max-width: 560px;
      width: 100%;
      max-height: calc(100dvh - 64px);
      overflow-y: auto;
      box-sizing: border-box;
      background: var(--card-background-color);
      color: var(--primary-text-color);
      border-radius: 12px;
      padding: 20px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
    }
    h2 {
      margin: 0 0 12px;
      font-size: 1.25rem;
      font-weight: 500;
    }
    ::slotted(*) {
      display: block;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 16px;
      /* Keep the buttons reachable above the on-screen keyboard. */
      position: sticky;
      bottom: 0;
      background: var(--card-background-color);
      padding: 8px 0 0;
    }
    button {
      min-height: 44px;
      min-width: 44px;
      padding: 0 16px;
      font: inherit;
      border-radius: 8px;
      border: 1px solid var(--divider-color);
      background: transparent;
      color: var(--primary-text-color);
      cursor: pointer;
    }
    button.primary {
      background: var(--primary-color, #1f6f8b);
      border-color: transparent;
      color: var(--text-primary-color, #ffffff);
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 2px;
    }
  `;
	}
	willUpdate(e) {
		e.has("open") && (this.open ? this.previouslyFocused = this.getRootNode() instanceof Document ? document.activeElement : null : this.previouslyFocused !== null && (this.previouslyFocused.focus(), this.previouslyFocused = null));
	}
	firstUpdated() {
		this.open && this.focusFirst();
	}
	focusFirst() {
		(this.focusable()[0] ?? this).focus?.();
	}
	focusable() {
		return [...this.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")].filter((e) => !e.hasAttribute("disabled"));
	}
	onKeydown(e) {
		if (e.key === "Escape") {
			e.stopPropagation(), this.requestClose();
			return;
		}
		if (e.key !== "Tab") return;
		let t = this.focusable();
		if (t.length === 0) return;
		let n = t[0], r = t[t.length - 1], i = document.activeElement, a = i !== null && this.contains(i);
		e.shiftKey && (i === n || !a) ? (e.preventDefault(), r.focus()) : e.shiftKey || i !== r && a || (e.preventDefault(), n.focus());
	}
	requestClose() {
		this.dispatchEvent(new CustomEvent("dialog-close", {
			bubbles: !0,
			composed: !0
		}));
	}
	requestConfirm() {
		this.dispatchEvent(new CustomEvent("dialog-confirm", {
			bubbles: !0,
			composed: !0
		}));
	}
	onBackdrop() {
		this.requestClose();
	}
	render() {
		return this.open ? x`
      <div class="backdrop" @click=${this.onBackdrop} aria-hidden="true"></div>
      <div
        class="paper"
        role="dialog"
        aria-modal="true"
        aria-label=${this.title}
        tabindex="-1"
        @keydown=${this.onKeydown}
      >
        <h2>${this.title}</h2>
        <slot></slot>
        ${this.confirmLabel === "" ? "" : x`<div class="actions">
                <button @click=${this.requestClose}>Cancel</button>
                <button class="primary" @click=${this.requestConfirm}>${this.confirmLabel}</button>
              </div>`}
      </div>
    ` : x``;
	}
};
z([k()], G.prototype, "title", void 0), z([k({ attribute: "confirm-label" })], G.prototype, "confirmLabel", void 0), z([k({
	type: Boolean,
	reflect: !0
})], G.prototype, "open", void 0), G = z([O("hp-dialog")], G);
// src/components/money-input.ts
var K = class extends D {
	constructor(...e) {
		super(...e), this.label = "Amount", this.value = null, this.frequency = null, this.required = !1, this.text = "", this.touched = !1;
	}
	static {
		this.styles = o`
    :host {
      display: block;
    }
    label {
      display: block;
      font-size: 0.875rem;
      opacity: 0.75;
      margin-bottom: 4px;
    }
    input {
      box-sizing: border-box;
      width: 100%;
      min-height: 44px; /* touch target (plan §5) */
      padding: 8px 12px;
      font: inherit;
      font-variant-numeric: tabular-nums;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
    }
    input:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 1px;
    }
    input[aria-invalid="true"] {
      border-color: var(--error-color, #b4436c);
    }
    .hint {
      margin-top: 4px;
      font-size: 0.8125rem;
      opacity: 0.7;
      min-height: 1.2em;
      font-variant-numeric: tabular-nums;
    }
    .error {
      color: var(--error-color, #b4436c);
      opacity: 1;
    }
  `;
	}
	willUpdate(e) {
		e.has("value") && !this.touched && (this.text = this.value === null ? "" : tt(this.value));
	}
	onInput(e) {
		this.touched = !0;
		let t = e.target;
		this.text = t.value;
		let n = et(this.text);
		this.value = n, this.dispatchEvent(new CustomEvent("money-change", {
			detail: { value: n },
			bubbles: !1,
			composed: !0
		}));
	}
	invalid() {
		return this.touched && this.required && this.value === null;
	}
	render() {
		let e = `money-${this.label.toLowerCase().replace(/\W+/g, "-")}`, t = at(this.value, this.frequency);
		return x`
      <label for=${e}>${this.label}</label>
      <input
        id=${e}
        type="text"
        inputmode="decimal"
        autocomplete="off"
        .value=${this.text}
        @input=${this.onInput}
        aria-invalid=${this.invalid() ? "true" : "false"}
        aria-describedby=${`${e}-hint`}
      />
      <div
        id=${`${e}-hint`}
        class="hint ${this.invalid() ? "error" : ""}"
        role=${this.invalid() ? "alert" : "none"}
      >
        ${this.invalid() ? "Enter an amount, e.g. 1,234.56" : t}
      </div>
    `;
	}
};
z([k()], K.prototype, "label", void 0), z([k({ attribute: !1 })], K.prototype, "value", void 0), z([k({ attribute: !1 })], K.prototype, "frequency", void 0), z([k({
	type: Boolean,
	attribute: "required"
})], K.prototype, "required", void 0), z([A()], K.prototype, "text", void 0), z([A()], K.prototype, "touched", void 0), K = z([O("hp-money-input")], K);
// src/splits.ts
var xt = 1e4, St = class extends Error {};
function Ct(e, t) {
	let n = t.reduce((e, t) => e + t, 0);
	if (n <= 0) throw new St("weights must be positive");
	let r = t.map((t) => Math.floor(e * t / n)), i = t.map((t) => e * t % n), a = e - r.reduce((e, t) => e + t, 0), o = i.map((e, t) => ({
		remainder: e,
		index: t
	})).sort((e, t) => t.remainder - e.remainder || e.index - t.index).map((e) => e.index);
	for (let e of o) {
		if (a <= 0) break;
		r[e] = (r[e] ?? 0) + 1, --a;
	}
	return r;
}
function wt(e, t, n, r, i = {}) {
	if (n.length === 0) throw new St("a split needs at least one participant");
	let a;
	if (e === "equal") a = n.map(() => 1);
	else if (e === "percent") a = r;
	else if (e === "amount") return Object.fromEntries(n.map((e, t) => [e, r[t] ?? 0]));
	else {
		let e = n.map((e) => i[e] ?? 0);
		if (e.some((e) => e < 0)) throw new St("income cannot be negative");
		a = e.reduce((e, t) => e + t, 0) === 0 ? n.map(() => 1) : e;
	}
	let o = Ct(t, a);
	return Object.fromEntries(n.map((e, t) => [e, o[t] ?? 0]));
}
function Tt(e, t, n, r) {
	if (t.length === 0) return "Choose at least one person.";
	if (e === "percent") {
		if (n.length !== t.length) return "Every person needs a percentage.";
		let e = n.reduce((e, t) => e + t, 0);
		if (e !== 1e4) return `Percentages must add up to 100% (${(e / 100).toFixed(2)}% so far).`;
	} else if (e === "amount") {
		if (n.length !== t.length) return "Every person needs an amount.";
		if (n.reduce((e, t) => e + t, 0) !== r) return "Amounts must add up to the bill total.";
	}
	return null;
}
// src/components/split-editor.ts
var Et = [
	{
		value: "equal",
		label: "Equally"
	},
	{
		value: "income",
		label: "By income"
	},
	{
		value: "percent",
		label: "By percentage"
	},
	{
		value: "amount",
		label: "By amount"
	}
], q = class extends D {
	constructor(...e) {
		super(...e), this.members = [], this.amount = 0, this.value = {
			method: "equal",
			participants: [],
			values: []
		}, this.previewIncome = null, this.incomeShares = null, this.incomePreviewError = null, this.previewTimer = null;
	}
	static {
		this.styles = o`
    :host {
      display: block;
    }
    fieldset {
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      margin: 0 0 12px;
      padding: 8px 12px 12px;
    }
    legend {
      font-size: 0.875rem;
      padding: 0 4px;
      opacity: 0.75;
    }
    select {
      min-height: 44px;
      font: inherit;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      padding: 0 8px;
      width: 100%;
      box-sizing: border-box;
    }
    .person {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      flex-wrap: wrap;
    }
    .person label {
      display: flex;
      align-items: center;
      gap: 8px;
      flex: 1;
      min-width: 0;
    }
    .swatch {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      flex: none;
    }
    .share {
      font-variant-numeric: tabular-nums;
      opacity: 0.8;
      min-width: 7ch;
      text-align: right;
    }
    input[type="checkbox"] {
      width: 20px;
      height: 20px;
    }
    input[type="number"] {
      min-height: 44px;
      width: 9ch;
      font: inherit;
      font-variant-numeric: tabular-nums;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      padding: 0 8px;
      box-sizing: border-box;
    }
    .totals {
      margin: 8px 0 0;
      font-size: 0.875rem;
      font-variant-numeric: tabular-nums;
    }
    .bad {
      color: var(--error-color, #b4436c);
    }
    .good {
      color: var(--success-color, #2a9d8f);
    }
    .note {
      font-size: 0.8125rem;
      opacity: 0.7;
      margin: 8px 0 0;
    }
  `;
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.previewTimer !== null && clearTimeout(this.previewTimer);
	}
	firstUpdated() {
		this.emitChange();
	}
	willUpdate(e) {
		(e.has("value") || e.has("amount") || e.has("previewIncome")) && this.value.method === "income" && this.scheduleIncomePreview();
	}
	scheduleIncomePreview() {
		this.previewTimer !== null && clearTimeout(this.previewTimer), this.previewIncome === null || this.value.participants.length === 0 ? this.incomeShares = null : this.previewTimer = setTimeout(() => {
			let e = this.previewIncome, t = this.value;
			e !== null && e(this.amount, t).then((e) => {
				this.incomeShares = e, this.incomePreviewError = null;
			}).catch((e) => {
				this.incomeShares = null, this.incomePreviewError = e instanceof Error ? e.message : "Preview failed.";
			});
		}, 250);
	}
	toggleParticipant(e, t) {
		let n = t ? [...this.value.participants, e] : this.value.participants.filter((t) => t !== e), r = t ? [...this.value.values] : this.value.participants.map((e, t) => ({
			id: e,
			index: t
		})).filter(({ id: t }) => t !== e).map(({ index: e }) => this.value.values[e] ?? 0);
		this.setValue({
			...this.value,
			participants: n,
			values: r
		});
	}
	setValue(e) {
		this.value = e, this.emitChange();
	}
	emitChange() {
		let e = this.problem();
		this.dispatchEvent(new CustomEvent("split-change", {
			detail: {
				split: this.value,
				valid: e === null,
				problem: e
			},
			bubbles: !1,
			composed: !0
		}));
	}
	problem() {
		return this.value.method === "income" ? this.value.participants.length === 0 ? "Choose at least one person." : null : Tt(this.value.method, this.value.participants, this.value.values, this.amount);
	}
	shares() {
		if (this.problem() !== null && this.value.method !== "percent" && this.value.method !== "amount") return null;
		try {
			return this.value.method === "income" ? this.incomeShares : wt(this.value.method, this.amount, this.value.participants, this.value.values, {});
		} catch {
			return null;
		}
	}
	onMethod(e) {
		let t = e.target.value, n = t === "percent" ? this.value.participants.map(() => this.value.participants.length > 0 ? Math.floor(xt / this.value.participants.length) : 0) : t === "amount" ? this.value.participants.map(() => 0) : [];
		this.setValue({
			method: t,
			participants: this.value.participants,
			values: n
		});
	}
	onValueChange(e, t) {
		let n = [...this.value.values], r = Number(t);
		n[e] = Number.isFinite(r) ? (this.value.method, Math.round(r * 100)) : 0, this.setValue({
			...this.value,
			values: n
		});
	}
	weightInput(e, t) {
		let n = String((this.value.values[t] ?? 0) / 100);
		return x`
      <input
        type="number"
        inputmode="decimal"
        step=${this.value.method === "percent" ? "0.5" : "0.01"}
        min="0"
        .value=${n}
        aria-label=${`${e.display_name} ${this.value.method === "percent" ? "percentage" : "amount"}`}
        @input=${(e) => this.onValueChange(t, e.target.value)}
      />
      ${this.value.method === "percent" ? "%" : ""}
    `;
	}
	render() {
		let e = this.shares(), t = this.problem(), n = this.value.method === "percent" || this.value.method === "amount" ? this.value.values.reduce((e, t) => e + t, 0) / 100 : null;
		return x`
      <fieldset>
        <legend>Split</legend>
        <select aria-label="Split method" @change=${this.onMethod}>
          ${Et.map((e) => x`
              <option value=${e.value} ?selected=${this.value.method === e.value}>
                ${e.label}
              </option>
            `)}
        </select>

        ${this.members.length === 0 ? x`<p class="note">No active members yet.</p>` : this.members.map((t) => {
			let n = this.value.participants.indexOf(t.id), r = n !== -1;
			return x`
                  <div class="person">
                    <label>
                      <input
                        type="checkbox"
                        .checked=${r}
                        @change=${(e) => this.toggleParticipant(t.id, e.target.checked)}
                        aria-label=${`Include ${t.display_name}`}
                      />
                      <span
                        class="swatch"
                        style="background:${t.colour}"
                        aria-hidden="true"
                      ></span>
                      <span>${t.display_name}</span>
                    </label>
                    ${r && (this.value.method === "percent" || this.value.method === "amount") ? this.weightInput(t, n) : ""}
                    ${r && e ? x`<span class="share">${L(e[t.id] ?? 0)}</span>` : ""}
                  </div>
                `;
		})}
        ${n === null ? "" : x`<p class="totals ${t === null ? "good" : "bad"}" role="status">
                ${this.value.method === "percent" ? "Total" : "Sum"}:
                ${n.toFixed(2)}${this.value.method === "percent" ? "%" : ""}
                ${this.value.method === "amount" ? ` of ${L(this.amount)}` : ""}
                ${t === null ? " ✓" : ""}
              </p>`}
        ${t === null ? "" : x`<p class="totals bad" role="alert">${t}</p>`}
        ${this.value.method === "income" ? x`<p class="note">
                Shares follow each person's income; everyone included must have income sharing on.
                Others in a proportional split can work out your income from your share.
              </p>` : ""}
        ${this.incomePreviewError === null ? "" : x`<p class="totals bad" role="alert">${this.incomePreviewError}</p>`}
      </fieldset>
    `;
	}
};
z([k({ attribute: !1 })], q.prototype, "members", void 0), z([k({ type: Number })], q.prototype, "amount", void 0), z([k({ attribute: !1 })], q.prototype, "value", void 0), z([k({ attribute: !1 })], q.prototype, "previewIncome", void 0), z([A()], q.prototype, "incomeShares", void 0), z([A()], q.prototype, "incomePreviewError", void 0), q = z([O("hp-split-editor")], q);
// src/screens/bill-edit.ts
function Dt() {
	return {
		name: "",
		category: "",
		amountText: "",
		amount: null,
		oneOff: !1,
		frequency: "monthly",
		anchorDate: I(),
		endDate: "",
		notes: "",
		split: {
			method: "equal",
			participants: [],
			values: []
		}
	};
}
function Ot(e) {
	return {
		name: e.name,
		category: e.category,
		amountText: String(e.amount / 100),
		amount: e.amount,
		oneOff: e.one_off,
		frequency: e.frequency,
		anchorDate: e.anchor_date,
		endDate: e.end_date ?? "",
		notes: e.notes,
		split: {
			...e.split,
			participants: [...e.split.participants],
			values: [...e.split.values]
		}
	};
}
var J = class extends D {
	constructor(...e) {
		super(...e), this.ctx = null, this.billId = null, this.form = Dt(), this.loaded = !1, this.saving = !1, this.error = null, this.saved = !1, this.splitValid = !1, this.splitProblem = null, this.confirmingDelete = !1, this.confirmingEnd = !1, this.revision = 0, this.unsubscribe = null;
	}
	static {
		this.styles = o`
    :host {
      display: block;
      max-width: 640px;
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .field label {
      font-size: 0.875rem;
      opacity: 0.75;
    }
    .field input[type="text"],
    .field input[type="date"],
    .field select,
    .field textarea {
      min-height: 44px;
      font: inherit;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      padding: 8px 12px;
      box-sizing: border-box;
      width: 100%;
    }
    .field textarea {
      min-height: 88px;
      resize: vertical;
    }
    .field input:focus-visible,
    .field select:focus-visible,
    .field textarea:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 1px;
    }
    .inline {
      display: flex;
      gap: 16px;
      flex-wrap: wrap;
    }
    .inline > .field {
      flex: 1 1 200px;
    }
    .toggle {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
    }
    .toggle input {
      width: 20px;
      height: 20px;
    }
    .actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    button {
      min-height: 44px;
      padding: 0 20px;
      font: inherit;
      border-radius: 8px;
      border: 1px solid var(--divider-color);
      background: transparent;
      color: var(--primary-text-color);
      cursor: pointer;
    }
    button.primary {
      background: var(--primary-color, #1f6f8b);
      border-color: transparent;
      color: var(--text-primary-color, #fff);
    }
    button.danger {
      color: var(--error-color, #b4436c);
      border-color: var(--error-color, #b4436c);
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 2px;
    }
    .banner {
      margin: 0;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 0.875rem;
    }
    .banner.error {
      background: color-mix(in srgb, var(--error-color, #b4436c) 15%, transparent);
      border: 1px solid var(--error-color, #b4436c);
    }
    .banner.info {
      background: color-mix(in srgb, var(--primary-color, #1f6f8b) 12%, transparent);
      border: 1px solid var(--divider-color);
    }
    .banner.success {
      background: color-mix(in srgb, var(--success-color, #2a9d8f) 15%, transparent);
      border: 1px solid var(--success-color, #2a9d8f);
    }
  `;
	}
	connectedCallback() {
		super.connectedCallback(), this.ctx !== null && (this.unsubscribe = this.ctx.store.subscribe(() => this.onStoreChange()));
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.unsubscribe?.(), this.unsubscribe = null;
	}
	willUpdate(e) {
		e.has("ctx") && this.ctx !== null && this.unsubscribe === null && (this.unsubscribe = this.ctx.store.subscribe(() => this.onStoreChange())), (e.has("ctx") || e.has("billId")) && !this.loaded && this.loadForm();
	}
	updated() {
		U(this.shadowRoot, "bill-frequency", this.form.frequency ?? "monthly");
	}
	onStoreChange() {
		this.loaded || this.loadForm();
	}
	loadForm() {
		let e = this.ctx?.store;
		if (e === void 0) return;
		if (this.billId === null) {
			this.form = Dt(), this.revision = 0, this.loaded = !0;
			let t = e.state.session?.member;
			t != null && this.form.split.participants.length === 0 && (this.form = {
				...this.form,
				split: {
					...this.form.split,
					participants: [t.id]
				}
			});
			return;
		}
		let t = e.state.bills.find((e) => e.id === this.billId);
		t === void 0 ? e.state.loading || (this.error = "This bill no longer exists.", this.loaded = !0) : (this.form = Ot(t), this.revision = t.revision, this.loaded = !0);
	}
	onSplitChange(e) {
		this.form = {
			...this.form,
			split: e.detail.split
		}, this.saved = !1, this.splitValid = e.detail.valid, this.splitProblem = e.detail.problem;
	}
	edit(e) {
		this.form = {
			...this.form,
			...e
		}, this.saved = !1;
	}
	async save() {
		let e = this.ctx, t = e?.store;
		if (e === null || t === void 0 || this.saving) return;
		if (this.form.name.trim() === "") {
			this.error = "Give the bill a name.";
			return;
		}
		if (this.form.amount === null || this.form.amount <= 0) {
			this.error = "Enter an amount greater than zero.";
			return;
		}
		if (!this.splitValid) {
			this.error = this.splitProblem ?? "The split is not complete.";
			return;
		}
		this.saving = !0, this.error = null;
		let n = {
			name: this.form.name.trim(),
			category: this.form.category.trim(),
			amount: this.form.amount,
			one_off: this.form.oneOff,
			frequency: this.form.oneOff ? null : this.form.frequency,
			anchor_date: this.form.anchorDate,
			split: this.form.split,
			notes: this.form.notes
		};
		try {
			if (this.billId === null) {
				let e = await t.api.billCreate(n);
				window.history.replaceState(null, "", M("bill-edit", e.bill.id)), window.dispatchEvent(new CustomEvent("location-changed")), this.billId = e.bill.id, this.revision = e.bill.revision;
			} else {
				let e = await t.api.billUpdate(this.billId, this.revision, n);
				this.revision = e.bill.revision, this.form = Ot(e.bill);
			}
			await t.refresh("bills"), this.saved = !0;
		} catch (e) {
			this.handleError(e);
		} finally {
			this.saving = !1;
		}
	}
	handleError(e) {
		e instanceof N && e.code === "conflict" ? (this.error = "This bill changed in another session. Reload to see the latest, then re-apply your edit.", this.ctx?.store.refresh("bills")) : this.error = e instanceof Error ? e.message : "Saving failed.";
	}
	async endBill() {
		let e = this.ctx;
		if (e !== null && this.billId !== null && this.form.endDate !== "") {
			this.confirmingEnd = !1;
			try {
				await e.store.api.billEnd(this.billId, this.form.endDate), await e.store.refresh("bills"), this.loadForm();
			} catch (e) {
				this.error = e instanceof Error ? e.message : "Ending the bill failed.";
			}
		}
	}
	async deleteBill() {
		let e = this.ctx;
		if (e !== null && this.billId !== null) {
			this.confirmingDelete = !1;
			try {
				await e.store.api.billDelete(this.billId), e.navigate(M("bills"));
			} catch (e) {
				this.error = e instanceof N ? e.message : "Deleting failed. A bill with a paid share cannot be deleted.";
			}
		}
	}
	render() {
		let e = this.ctx;
		if (e === null) return x`<p>Loading…</p>`;
		if (!this.loaded) return x`<p role="status">Loading…</p>`;
		let t = e.store, n = t.state.roster.filter((e) => e.active), r = this.form.name.trim() !== "" && this.splitValid && !this.saving;
		return x`
      <form
        @submit=${(e) => {
			e.preventDefault(), this.save();
		}}
      >
        ${this.error === null ? "" : x`<p class="banner error" role="alert">${this.error}</p>`}
        ${this.saved ? x`<p class="banner success" role="status">Saved.</p>` : ""}

        <div class="field">
          <label for="bill-name">Name</label>
          <input
            id="bill-name"
            type="text"
            .value=${this.form.name}
            @input=${(e) => {
			this.edit({ name: e.target.value });
		}}
          />
        </div>

        <div class="inline">
          <div class="field">
            <label for="bill-category">Category</label>
            <input
              id="bill-category"
              type="text"
              list="homepot-categories"
              .value=${this.form.category}
              @input=${(e) => {
			this.edit({ category: e.target.value });
		}}
            />
            <datalist id="homepot-categories">
              ${[...new Set(t.state.bills.map((e) => e.category).filter((e) => e !== ""))].map((e) => x`<option value=${e}></option>`)}
            </datalist>
          </div>
          <div class="field">
            <hp-money-input
              label="Amount"
              required
              .value=${this.form.amount}
              .frequency=${this.form.oneOff ? null : this.form.frequency}
              @money-change=${(e) => {
			this.edit({
				amount: e.detail.value,
				amountText: e.detail.value === null ? "" : String(e.detail.value / 100)
			});
		}}
            ></hp-money-input>
          </div>
        </div>

        <div class="inline">
          <div class="toggle">
            <input
              id="bill-oneoff"
              type="checkbox"
              .checked=${this.form.oneOff}
              @change=${(e) => {
			this.edit({
				oneOff: e.target.checked,
				frequency: this.form.frequency ?? "monthly"
			});
		}}
            />
            <label for="bill-oneoff">One-off (no repeats)</label>
          </div>
          ${this.form.oneOff ? "" : x`<div class="field">
                  <label for="bill-frequency">Repeats</label>
                  <select
                    id="bill-frequency"
                    @change=${(e) => {
			this.edit({ frequency: e.target.value });
		}}
                  >
                    ${Qe.map((e) => x`<option value=${e.name}>${e.label}</option>`)}
                  </select>
                </div>`}
          <div class="field">
            <label for="bill-anchor">First due</label>
            <input
              id="bill-anchor"
              type="date"
              .value=${this.form.anchorDate}
              @change=${(e) => {
			this.edit({ anchorDate: e.target.value });
		}}
            />
          </div>
        </div>

        <hp-split-editor
          .members=${n}
          .amount=${this.form.amount ?? 0}
          .value=${this.form.split}
          .previewIncome=${(e, n) => t.api.previewSplit(e, n).then((e) => e.shares)}
          @split-change=${this.onSplitChange}
        ></hp-split-editor>

        <div class="field">
          <label for="bill-notes">Notes</label>
          <textarea
            id="bill-notes"
            .value=${this.form.notes}
            @input=${(e) => {
			this.edit({ notes: e.target.value });
		}}
          ></textarea>
        </div>

        <div class="actions">
          <button type="submit" class="primary" ?disabled=${!r}>
            ${this.saving ? "Saving…" : "Save"}
          </button>
          <button type="button" @click=${() => e.navigate(M("bills"))}>Cancel</button>
        </div>

        ${this.billId === null ? "" : x`<div class="field">
                  <label for="bill-end">End this bill on (optional)</label>
                  <div class="inline">
                    <input
                      id="bill-end"
                      type="date"
                      .value=${this.form.endDate}
                      @change=${(e) => {
			this.edit({ endDate: e.target.value });
		}}
                    />
                    <button
                      type="button"
                      ?disabled=${this.form.endDate === ""}
                      @click=${() => {
			this.confirmingEnd = !0, e.openDialog("bill-end", () => {
				this.confirmingEnd = !1;
			});
		}}
                    >
                      End bill
                    </button>
                  </div>
                </div>
                <div class="actions">
                  <button
                    type="button"
                    class="danger"
                    @click=${() => {
			this.confirmingDelete = !0, e.openDialog("bill-delete", () => {
				this.confirmingDelete = !1;
			});
		}}
                  >
                    Delete bill
                  </button>
                </div>`}
      </form>

      <hp-dialog
        .open=${this.confirmingEnd}
        title="End this bill?"
        confirm-label="End bill"
        @dialog-confirm=${() => {
			this.confirmingEnd = !1, e.dismissDialog("bill-end"), this.endBill();
		}}
        @dialog-close=${() => {
			this.confirmingEnd = !1, e.dismissDialog("bill-end");
		}}
      >
        <p>
          The bill stops after
          <strong>${this.form.endDate || "the chosen date"}</strong>. Past entries and paid shares
          stay as history.
        </p>
      </hp-dialog>

      <hp-dialog
        .open=${this.confirmingDelete}
        title="Delete this bill?"
        confirm-label="Delete"
        @dialog-confirm=${() => {
			this.confirmingDelete = !1, e.dismissDialog("bill-delete"), this.deleteBill();
		}}
        @dialog-close=${() => {
			this.confirmingDelete = !1, e.dismissDialog("bill-delete");
		}}
      >
        <p>
          This removes the bill and its unpaid entries. A bill with any paid share cannot be deleted
          — end it instead.
        </p>
      </hp-dialog>
    `;
	}
};
z([k({ attribute: !1 })], J.prototype, "ctx", void 0), z([k({ attribute: !1 })], J.prototype, "billId", void 0), z([A()], J.prototype, "form", void 0), z([A()], J.prototype, "loaded", void 0), z([A()], J.prototype, "saving", void 0), z([A()], J.prototype, "error", void 0), z([A()], J.prototype, "saved", void 0), z([A()], J.prototype, "splitValid", void 0), z([A()], J.prototype, "splitProblem", void 0), z([A()], J.prototype, "confirmingDelete", void 0), z([A()], J.prototype, "confirmingEnd", void 0), J = z([O("screen-bill-edit")], J);
// src/calendar.ts
var kt = [
	"Mon",
	"Tue",
	"Wed",
	"Thu",
	"Fri",
	"Sat",
	"Sun"
];
function At() {
	return kt;
}
function jt(e, t, n) {
	let r = /* @__PURE__ */ new Map();
	for (let e of n) {
		let t = r.get(e.due_date);
		t === void 0 ? r.set(e.due_date, [e]) : t.push(e);
	}
	for (let e of r.values()) e.sort((e, t) => e.name.localeCompare(t.name));
	let i = (new Date(e, t - 1, 1).getDay() + 6) % 7, a = new Date(e, t, 0).getDate(), o = [];
	for (let e = 0; e < i; e++) o.push({
		day: null,
		iso: null,
		entries: []
	});
	for (let n = 1; n <= a; n++) {
		let i = `${e}-${String(t).padStart(2, "0")}-${String(n).padStart(2, "0")}`;
		o.push({
			day: n,
			iso: i,
			entries: r.get(i) ?? []
		});
	}
	for (; o.length % 7 != 0;) o.push({
		day: null,
		iso: null,
		entries: []
	});
	let s = [];
	for (let e = 0; e < o.length; e += 7) s.push(o.slice(e, e + 7));
	return s;
}
function Mt(e) {
	return e.reduce((e, t) => e + t.amount, 0);
}
// src/screens/calendar.ts
var Nt = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December"
], Y = class extends D {
	constructor(...e) {
		super(...e), this.ctx = null, this.year = (/* @__PURE__ */ new Date()).getFullYear(), this.month = (/* @__PURE__ */ new Date()).getMonth() + 1, this.entries = [], this.loading = !0, this.error = null, this.loadSeq = 0, this.unsubscribe = null;
	}
	static {
		this.styles = o`
    :host {
      display: block;
      max-width: 900px;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    .head h2 {
      margin: 0;
      font-size: 1rem;
      font-weight: 600;
    }
    .head button {
      min-width: 44px;
      min-height: 44px;
      font: inherit;
      font-size: 1.125rem;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      cursor: pointer;
    }
    .head button:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 2px;
    }
    .meta {
      font-size: 0.875rem;
      opacity: 0.75;
      margin: 0 0 12px;
    }
    table.calendar {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    table.calendar th {
      font-size: 0.75rem;
      font-weight: 500;
      opacity: 0.75;
      text-align: left;
      padding: 4px 6px;
    }
    td.day {
      vertical-align: top;
      width: 14.2857%;
      height: 88px;
      padding: 4px 6px;
      border: 1px solid var(--divider-color);
      box-sizing: border-box;
      overflow-wrap: anywhere;
    }
    td.day.pad {
      background: color-mix(in srgb, var(--divider-color) 25%, transparent);
    }
    td.day .num {
      display: block;
      font-size: 0.8125rem;
      opacity: 0.75;
    }
    td.day[aria-current="date"] .num {
      color: var(--primary-color, #1f6f8b);
      font-weight: 600;
      opacity: 1;
    }
    ul.bills {
      list-style: none;
      margin: 2px 0 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    ul.bills li {
      line-height: 1.2;
    }
    .bill-name {
      display: block;
      font-size: 0.6875rem;
      font-weight: 500;
    }
    .bill-amount {
      display: block;
      font-size: 0.6875rem;
      opacity: 0.8;
      font-variant-numeric: tabular-nums;
    }
    .empty {
      padding: 16px;
      text-align: center;
      opacity: 0.75;
      border: 1px dashed var(--divider-color);
      border-radius: 12px;
    }
    .banner {
      margin: 0 0 12px;
      padding: 10px 12px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--error-color, #b4436c) 15%, transparent);
      border: 1px solid var(--error-color, #b4436c);
      font-size: 0.875rem;
    }
  `;
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.unsubscribe?.(), this.unsubscribe = null;
	}
	willUpdate(e) {
		e.has("ctx") && this.ctx !== null && this.unsubscribe === null && (this.unsubscribe = this.ctx.store.subscribe(() => {
			this.load();
		}), this.load());
	}
	async load() {
		let e = this.ctx;
		if (e === null) return;
		let t = ++this.loadSeq;
		this.loading = !0;
		try {
			let n = await e.store.api.monthGet(this.year, this.month);
			if (t !== this.loadSeq) return;
			this.entries = n.entries, this.error = null;
		} catch (e) {
			if (t !== this.loadSeq) return;
			this.error = e instanceof Error ? e.message : "Loading the calendar failed.";
		} finally {
			t === this.loadSeq && (this.loading = !1);
		}
	}
	moveMonth(e) {
		let t = this.year * 12 + (this.month - 1) + e;
		this.year = Math.floor(t / 12), this.month = t % 12 + 1, this.load();
	}
	renderDay(e) {
		if (e.day === null) return x`<td class="day pad"></td>`;
		let t = e.iso === I();
		return x`
      <td
        class="day ${e.entries.length > 0 ? "has-bills" : ""}"
        aria-current=${t ? "date" : "false"}
      >
        <span class="num">${e.day}</span>
        ${e.entries.length === 0 ? "" : x`<ul class="bills">
                ${e.entries.map((e) => x`
                    <li>
                      <span class="bill-name">${e.name}</span>
                      <span class="bill-amount">${L(e.amount)}</span>
                    </li>
                  `)}
              </ul>`}
      </td>
    `;
	}
	render() {
		let e = this.ctx;
		if (e === null) return x`<p>Loading…</p>`;
		let t = e.store.state.session, n = t?.member;
		if (t !== null && n === null) return x`
        <div class="empty">
          <p>You are not a HomePot member yet.</p>
          <p>Ask an admin to turn you on in Settings → Members.</p>
        </div>
      `;
		if (n != null && !n.active) return x`<div class="empty"><p>HomePot is turned off for you.</p></div>`;
		let r = jt(this.year, this.month, this.entries), i = Mt(this.entries);
		return x`
      <div class="head">
        <button aria-label="Previous month" @click=${() => this.moveMonth(-1)}>‹</button>
        <h2>${Nt[this.month - 1]} ${this.year}</h2>
        <button aria-label="Next month" @click=${() => this.moveMonth(1)}>›</button>
      </div>
      ${this.error === null ? "" : x`<p class="banner" role="alert">
              ${this.error}
              <button @click=${() => void this.load()}>Retry</button>
            </p>`}
      <p class="meta">
        ${this.entries.length === 0 ? "No bills this month." : `${L(i)} in bills this month`}
      </p>
      ${this.loading && this.entries.length === 0 ? x`<p role="status">Loading…</p>` : x`<table class="calendar">
              <thead>
                <tr>
                  ${At().map((e) => x`<th scope="col">${e}</th>`)}
                </tr>
              </thead>
              <tbody>
                ${r.map((e) => x`<tr>
                      ${e.map((e) => this.renderDay(e))}
                    </tr>`)}
              </tbody>
            </table>`}
    `;
	}
};
z([k({ attribute: !1 })], Y.prototype, "ctx", void 0), z([A()], Y.prototype, "year", void 0), z([A()], Y.prototype, "month", void 0), z([A()], Y.prototype, "entries", void 0), z([A()], Y.prototype, "loading", void 0), z([A()], Y.prototype, "error", void 0), Y = z([O("screen-calendar")], Y);
// src/goals.ts
function Pt(e, t) {
	let n = e.split("-").map(Number), r = n[0] ?? t.getFullYear(), i = n[1] ?? 1;
	return (r - t.getFullYear()) * 12 + (i - (t.getMonth() + 1)) + 1;
}
function Ft(e, t) {
	return t <= 0 ? 0 : Math.max(0, Math.min(100, Math.round(e / t * 100)));
}
var It = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December"
];
function Lt(e) {
	let [t, n, r] = e.split("-").map(Number);
	return `${r} ${It[(n ?? 1) - 1] ?? ""} ${t}`;
}
function Rt(e, t, n) {
	if (t.participants.length === 0) return "Choose at least one person.";
	if (e !== "joint") return null;
	if (t.method === "percent") {
		if (t.values.length !== t.participants.length) return "Every person needs a percentage.";
		if (t.values.reduce((e, t) => e + t, 0) !== 1e4) return "Percentages must add up to 100%.";
	} else if (t.method === "amount") {
		if (n === null) return "An amount split needs a planned monthly figure to total.";
		if (t.values.length !== t.participants.length) return "Every person needs an amount.";
		if (t.values.reduce((e, t) => e + t, 0) !== n) return "Amounts must add up to the planned monthly figure.";
	}
	return null;
}
// src/screens/goals.ts
function zt(e) {
	return {
		id: null,
		revision: 0,
		goalType: "personal",
		name: "",
		target: null,
		targetDate: I(),
		plannedMonthly: null,
		split: {
			method: "equal",
			participants: e === null ? [] : [e],
			values: []
		}
	};
}
function Bt(e) {
	return {
		id: e.id,
		revision: e.revision,
		goalType: e.type,
		name: e.name,
		target: e.target,
		targetDate: e.target_date,
		plannedMonthly: e.planned_monthly,
		split: {
			...e.split,
			participants: [...e.split.participants],
			values: [...e.split.values]
		}
	};
}
var X = class extends D {
	constructor(...e) {
		super(...e), this.ctx = null, this.form = zt(null), this.editorOpen = !1, this.contributionForm = null, this.confirmingArchive = null, this.confirmingDelete = null, this.expandedId = null, this.saving = !1, this.saved = !1, this.error = null, this.unsubscribe = null;
	}
	static {
		this.styles = o`
    :host {
      display: block;
      max-width: 720px;
    }
    h2 {
      font-size: 1rem;
      font-weight: 600;
      margin: 20px 0 8px;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    li.card {
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 12px;
      padding: 12px;
    }
    li.card.archived {
      opacity: 0.75;
    }
    .row {
      display: flex;
      align-items: baseline;
      gap: 8px;
      flex-wrap: wrap;
    }
    .row .name {
      font-weight: 500;
      flex: 1;
      min-width: 0;
    }
    .badge {
      display: inline-block;
      font-size: 0.75rem;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid currentColor;
    }
    .badge.joint {
      color: var(--primary-color, #1f6f8b);
    }
    .badge.personal {
      opacity: 0.75;
    }
    .badge.overdue {
      color: var(--error-color, #b4436c);
    }
    .badge.reached {
      color: var(--success-color, #2a9d8f);
    }
    .badge.archived {
      opacity: 0.75;
    }
    .meta {
      font-size: 0.8125rem;
      opacity: 0.7;
      margin-top: 2px;
    }
    .progress {
      margin-top: 8px;
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .progress hp-ring {
      width: 96px;
      flex: none;
    }
    .figures {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
      margin-top: 0;
      font-size: 0.875rem;
      font-variant-numeric: tabular-nums;
    }
    .figures .suggested {
      font-weight: 600;
    }
    .projection {
      margin-top: 8px;
    }
    .shares {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 32px;
      padding: 0 10px;
      border-radius: 999px;
      border: 1px solid var(--divider-color);
      font-size: 0.8125rem;
      font-variant-numeric: tabular-nums;
    }
    .chip .dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      flex: none;
    }
    .actions {
      display: flex;
      gap: 8px;
      margin-top: 8px;
      flex-wrap: wrap;
    }
    button {
      min-height: 44px; /* touch target (plan §5) */
      padding: 0 14px;
      font: inherit;
      font-size: 0.875rem;
      color: var(--primary-text-color);
      background: transparent;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      cursor: pointer;
    }
    button.primary {
      background: var(--primary-color, #1f6f8b);
      border-color: transparent;
      color: var(--text-primary-color, #fff);
    }
    button.danger {
      color: var(--error-color, #b4436c);
      border-color: var(--error-color, #b4436c);
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 2px;
    }
    .contributions {
      margin-top: 8px;
      border-top: 1px solid var(--divider-color);
      padding-top: 8px;
    }
    .contributions li {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      min-height: 44px;
      font-size: 0.875rem;
    }
    .contributions .who {
      flex: 1;
      min-width: 0;
    }
    .contributions .amount {
      font-variant-numeric: tabular-nums;
    }
    .contributions .amount.withdrawal {
      color: var(--error-color, #b4436c);
    }
    .contributions .note {
      width: 100%;
      font-size: 0.8125rem;
      opacity: 0.7;
    }
    .contributions button {
      min-height: 36px;
      padding: 0 10px;
      font-size: 0.8125rem;
    }
    .empty {
      padding: 24px;
      text-align: center;
      opacity: 0.75;
      border: 1px dashed var(--divider-color);
      border-radius: 12px;
    }
    .banner {
      margin: 0 0 12px;
      padding: 10px 12px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--error-color, #b4436c) 15%, transparent);
      border: 1px solid var(--error-color, #b4436c);
      font-size: 0.875rem;
    }
    .banner.success {
      background: color-mix(in srgb, var(--success-color, #2a9d8f) 15%, transparent);
      border-color: var(--success-color, #2a9d8f);
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-bottom: 12px;
    }
    .field > label {
      font-size: 0.875rem;
      opacity: 0.75;
    }
    .field input[type="text"],
    .field input[type="date"],
    .field select {
      min-height: 44px;
      font: inherit;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      padding: 8px 12px;
      box-sizing: border-box;
      width: 100%;
    }
    .toggle {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      margin-bottom: 12px;
    }
    .toggle input {
      width: 20px;
      height: 20px;
    }
  `;
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.unsubscribe?.(), this.unsubscribe = null;
	}
	willUpdate(e) {
		e.has("ctx") && this.ctx !== null && this.unsubscribe === null && (this.unsubscribe = this.ctx.store.subscribe(() => this.requestUpdate()));
	}
	updated() {
		U(this.shadowRoot, "goal-type", this.form.goalType);
	}
	openEditor(e) {
		let t = this.ctx?.store.state.session?.member?.id ?? null;
		this.form = e === null ? zt(t) : Bt(e), this.error = null, this.saved = !1, this.editorOpen = !0, this.ctx?.openDialog("goal-editor", () => {
			this.editorOpen = !1;
		});
	}
	closeEditor() {
		this.editorOpen = !1, this.ctx?.dismissDialog("goal-editor");
	}
	onSplitChange(e) {
		this.form = {
			...this.form,
			split: e.detail.split
		};
	}
	async saveGoal() {
		let e = this.ctx;
		if (e === null || this.saving) return;
		if (this.form.name.trim() === "") {
			this.error = "Give the goal a name.";
			return;
		}
		if (this.form.target === null || this.form.target <= 0) {
			this.error = "Enter a target greater than zero.";
			return;
		}
		if (this.form.targetDate === "") {
			this.error = "Choose a target date.";
			return;
		}
		let t = Rt(this.form.goalType, this.form.split, this.form.plannedMonthly);
		if (t !== null) {
			this.error = t;
			return;
		}
		this.saving = !0, this.error = null;
		let n = this.form.targetDate;
		try {
			if (this.form.id === null) await e.store.api.goalCreate({
				goal_type: this.form.goalType,
				name: this.form.name.trim(),
				target: this.form.target,
				target_date: n,
				...this.form.plannedMonthly === null ? {} : { planned_monthly: this.form.plannedMonthly },
				...this.form.goalType === "joint" ? { split: this.form.split } : {}
			});
			else {
				let t = {
					name: this.form.name.trim(),
					target: this.form.target,
					target_date: n,
					planned_monthly: this.form.plannedMonthly
				};
				this.form.goalType === "joint" && (t.split = this.form.split), await e.store.api.goalUpdate(this.form.id, this.form.revision, t);
			}
			await e.store.refresh("goals"), this.closeEditor(), this.saved = !0;
		} catch (e) {
			this.handleError(e);
		} finally {
			this.saving = !1;
		}
	}
	handleError(e) {
		e instanceof N && e.code === "conflict" ? (this.error = "This goal changed in another session. Reload and try again.", this.ctx?.store.refresh("goals")) : this.error = e instanceof Error ? e.message : "Saving failed.";
	}
	openContribution(e) {
		this.contributionForm = {
			goalId: e.id,
			amount: null,
			withdraw: !1,
			date: I(),
			note: ""
		}, this.error = null, this.saved = !1, this.ctx?.openDialog("goal-contribution", () => {
			this.contributionForm = null;
		});
	}
	async saveContribution() {
		let e = this.ctx, t = this.contributionForm;
		if (!(e === null || t === null || this.saving)) {
			if (t.amount === null || t.amount <= 0) this.error = "Enter an amount greater than zero.";
			else {
				this.saving = !0, this.error = null;
				try {
					await e.store.api.contributionAdd(t.goalId, t.withdraw ? -t.amount : t.amount, t.date, t.note), await e.store.refresh("goals"), this.contributionForm = null, e.dismissDialog("goal-contribution"), this.saved = !0;
				} catch (e) {
					this.error = e instanceof Error ? e.message : "Saving the contribution failed.";
				} finally {
					this.saving = !1;
				}
			}
		}
	}
	async deleteContribution(e) {
		let t = this.ctx;
		if (t !== null) try {
			await t.store.api.contributionDelete(e.id), await t.store.refresh("goals");
		} catch (e) {
			this.error = e instanceof Error ? e.message : "Deleting failed.";
		}
	}
	async archiveGoal(e) {
		let t = this.ctx;
		if (t !== null) {
			this.confirmingArchive = null, t.dismissDialog("goal-archive");
			try {
				await t.store.api.goalArchive(e.id), await t.store.refresh("goals");
			} catch (e) {
				this.error = e instanceof Error ? e.message : "Archiving failed.";
			}
		}
	}
	async restoreGoal(e) {
		let t = this.ctx;
		if (t !== null) try {
			await t.store.api.goalUpdate(e.id, e.revision, { archived: !1 }), await t.store.refresh("goals");
		} catch (e) {
			this.handleError(e);
		}
	}
	async deleteGoal(e) {
		let t = this.ctx;
		if (t !== null) {
			this.confirmingDelete = null, t.dismissDialog("goal-delete");
			try {
				await t.store.api.goalDelete(e.id), await t.store.refresh("goals");
			} catch (e) {
				this.error = e instanceof Error ? e.message : "Deleting failed.";
			}
		}
	}
	renderProjection(e, t) {
		if (t || e.overdue || e.suggested_monthly <= 0) return x``;
		let n = Pt(e.target_date, /* @__PURE__ */ new Date());
		return n < 1 ? x`` : x`
      <div class="projection">
        <hp-projection
          .saved=${e.saved}
          .target=${e.target}
          .monthly=${e.suggested_monthly}
          .months=${n}
        ></hp-projection>
        <p class="meta">
          Projection at the suggested ${L(e.suggested_monthly)}/month over ${n}
          month${n === 1 ? "" : "s"}.
        </p>
      </div>
    `;
	}
	renderGoal(e) {
		let t = this.ctx;
		if (t === null) return x`<li></li>`;
		let n = t.store, r = n.state.session?.member?.id ?? null, i = Ft(e.saved, e.target), a = e.saved >= e.target, o = n.state.contributions.filter((t) => t.goal_id === e.id).sort((e, t) => t.date.localeCompare(e.date) || e.id.localeCompare(t.id)), s = this.expandedId === e.id;
		return x`
      <li class="card ${e.archived ? "archived" : ""}">
        <div class="row">
          <span class="name">${e.name}</span>
          <span class="badge ${e.type}"> ${e.type === "joint" ? "Joint" : "Personal"} </span>
          ${e.archived ? x`<span class="badge archived">Archived</span>` : ""}
          ${e.overdue && !a ? x`<span class="badge overdue">Overdue</span>` : a ? x`<span class="badge reached">Target reached</span>` : ""}
        </div>
        <div class="meta">Target ${L(e.target)} by ${Lt(e.target_date)}</div>
        <div class="progress">
          <hp-ring
            .fraction=${e.target > 0 ? e.saved / e.target : 0}
            .colour=${e.overdue ? P.berry : P.teal}
            .caption=${`${i}%`}
          ></hp-ring>
          <div class="figures">
            <span>${L(e.saved)} of ${L(e.target)}</span>
            ${e.planned_monthly === null ? "" : x`<span>Planned ${L(e.planned_monthly)}/month</span>`}
            ${a ? x`<span class="suggested">Saved in full 🎉</span>` : e.overdue ? x`<span class="suggested">The target date has passed</span>` : x`<span class="suggested"
                      >Suggested ${L(e.suggested_monthly)}/month</span
                    >`}
          </div>
        </div>
        ${e.suggested_shares === null ? "" : x`<div class="shares">
                ${Object.entries(e.suggested_shares).map(([e, t]) => this.renderShareChip(e, t))}
              </div>`}
        ${this.renderProjection(e, a)}
        <div class="actions">
          ${e.archived ? x`<button @click=${() => void this.restoreGoal(e)}>Restore</button>` : x`<button class="primary" @click=${() => this.openContribution(e)}>
                    Add money
                  </button>
                  <button @click=${() => this.openEditor(e)}>Edit</button>
                  <button
                    @click=${() => {
			this.confirmingArchive = e, t.openDialog("goal-archive", () => {
				this.confirmingArchive = null;
			});
		}}
                  >
                    Archive
                  </button>`}
          <button
            class="danger"
            @click=${() => {
			this.confirmingDelete = e, t.openDialog("goal-delete", () => {
				this.confirmingDelete = null;
			});
		}}
          >
            Delete
          </button>
          <button
            aria-expanded=${s ? "true" : "false"}
            @click=${() => {
			this.expandedId = s ? null : e.id;
		}}
          >
            ${s ? "Hide history" : `History (${o.length})`}
          </button>
        </div>
        ${s ? x`<div class="contributions">
                ${o.length === 0 ? x`<p class="meta">No contributions yet.</p>` : x`<ul>
                        ${o.map((e) => this.renderContribution(e, r))}
                      </ul>`}
              </div>` : ""}
      </li>
    `;
	}
	renderShareChip(e, t) {
		let n = this.ctx?.store;
		return x`
      <span class="chip">
        <span
          class="dot"
          style="background:${n?.memberColour(e) ?? "#888888"}"
          aria-hidden="true"
        ></span>
        ${n?.memberName(e) ?? "Former member"} ${L(t)}
      </span>
    `;
	}
	renderContribution(e, t) {
		let n = this.ctx?.store, r = e.amount < 0;
		return x`
      <li>
        <span class="who">
          ${n?.memberName(e.member_id) ?? "Former member"} · ${e.date}
        </span>
        <span class="amount ${r ? "withdrawal" : ""}">
          ${r ? "−" : ""}${L(Math.abs(e.amount))}
        </span>
        ${e.member_id === t ? x`<button
                aria-label=${`Delete this contribution of ${L(Math.abs(e.amount))}`}
                @click=${() => void this.deleteContribution(e)}
              >
                Delete
              </button>` : ""}
        ${e.note === "" ? "" : x`<span class="note">${e.note}</span>`}
      </li>
    `;
	}
	renderGoalEditor() {
		let e = this.ctx;
		if (e === null) return x``;
		let t = e.store, n = t.state.roster.filter((e) => e.active), r = this.form.goalType === "joint", i = this.form.id !== null;
		return x`
      <hp-dialog
        .open=${this.editorOpen}
        title=${i ? "Edit goal" : "Add goal"}
        confirm-label=${this.saving ? "Saving…" : "Save"}
        @dialog-confirm=${() => void this.saveGoal()}
        @dialog-close=${this.closeEditor}
      >
        ${this.error === null ? "" : x`<p class="banner" role="alert">${this.error}</p>`}
        <div class="field">
          <label for="goal-name">Name</label>
          <input
            id="goal-name"
            type="text"
            .value=${this.form.name}
            @input=${(e) => {
			this.form = {
				...this.form,
				name: e.target.value
			};
		}}
          />
        </div>
        <div class="field">
          <label>Goal type</label>
          ${i ? x`<p class="meta">
                  ${this.form.goalType === "joint" ? "Joint" : "Personal"} — a goal's type is fixed
                  at creation.
                </p>` : x`<select
                  id="goal-type"
                  aria-label="Goal type"
                  @change=${(e) => {
			let n = e.target.value, r = t.state.session?.member?.id ?? null;
			this.form = {
				...this.form,
				goalType: n,
				split: n === "joint" ? {
					method: "equal",
					participants: r === null ? [] : [r],
					values: []
				} : this.form.split
			};
		}}
                >
                  <option value="personal">Personal (only you can see it)</option>
                  <option value="joint">Joint (visible to everyone)</option>
                </select>`}
        </div>
        <div class="field">
          <hp-money-input
            label="Target"
            required
            .value=${this.form.target}
            @money-change=${(e) => {
			this.form = {
				...this.form,
				target: e.detail.value
			};
		}}
          ></hp-money-input>
        </div>
        <div class="field">
          <label for="goal-target-date">Target date</label>
          <input
            id="goal-target-date"
            type="date"
            .value=${this.form.targetDate}
            @change=${(e) => {
			this.form = {
				...this.form,
				targetDate: e.target.value
			};
		}}
          />
        </div>
        <div class="field">
          <hp-money-input
            label="Planned monthly (optional)"
            .value=${this.form.plannedMonthly}
            @money-change=${(e) => {
			this.form = {
				...this.form,
				plannedMonthly: e.detail.value
			};
		}}
          ></hp-money-input>
        </div>
        ${r ? x`<hp-split-editor
                .members=${n}
                .amount=${this.form.plannedMonthly ?? 0}
                .value=${this.form.split}
                .previewIncome=${(e, n) => t.api.previewSplit(e, n).then((e) => e.shares)}
                @split-change=${this.onSplitChange}
              ></hp-split-editor>` : x`<p class="meta">
                A personal goal is visible only to you — including to HomePot admins — and its
                contributions are yours alone.
              </p>`}
        ${r ? x`<p class="meta">
                Joint goals are visible to every member, and every member can add money to them.
              </p>` : ""}
      </hp-dialog>
    `;
	}
	renderContributionDialog() {
		let e = this.ctx, t = this.contributionForm;
		if (e === null || t === null) return x``;
		let n = e.store.state.goals.find((e) => e.id === t.goalId);
		return x`
      <hp-dialog
        .open=${!0}
        title=${t.withdraw ? "Withdraw from goal" : `Add money to ${n?.name ?? "goal"}`}
        confirm-label=${this.saving ? "Saving…" : "Save"}
        @dialog-confirm=${() => void this.saveContribution()}
        @dialog-close=${() => {
			this.contributionForm = null, e.dismissDialog("goal-contribution");
		}}
      >
        ${this.error === null ? "" : x`<p class="banner" role="alert">${this.error}</p>`}
        <div class="toggle">
          <input
            id="goal-withdraw"
            type="checkbox"
            .checked=${t.withdraw}
            @change=${(e) => {
			this.contributionForm = {
				...t,
				withdraw: e.target.checked
			};
		}}
          />
          <label for="goal-withdraw">Withdraw (take money back out)</label>
        </div>
        <div class="field">
          <hp-money-input
            label="Amount"
            required
            .value=${t.amount}
            @money-change=${(e) => {
			this.contributionForm = {
				...t,
				amount: e.detail.value
			};
		}}
          ></hp-money-input>
        </div>
        <div class="field">
          <label for="goal-contribution-date">Date</label>
          <input
            id="goal-contribution-date"
            type="date"
            .value=${t.date}
            @change=${(e) => {
			this.contributionForm = {
				...t,
				date: e.target.value
			};
		}}
          />
        </div>
        <div class="field">
          <label for="goal-contribution-note">Note (optional)</label>
          <input
            id="goal-contribution-note"
            type="text"
            .value=${t.note}
            @input=${(e) => {
			this.contributionForm = {
				...t,
				note: e.target.value
			};
		}}
          />
        </div>
      </hp-dialog>
    `;
	}
	render() {
		let e = this.ctx;
		if (e === null) return x`<p>Loading…</p>`;
		let t = e.store, { state: n } = t, r = n.session?.member;
		if (n.session !== null && r === null) return x`
        <div class="empty">
          <p>You are not a HomePot member yet.</p>
          <p>Ask an admin to turn you on in Settings → Members.</p>
        </div>
      `;
		if (r != null && !r.active) return x`<div class="empty"><p>HomePot is turned off for you.</p></div>`;
		let i = n.goals.filter((e) => !e.archived), a = n.goals.filter((e) => e.archived);
		return x`
      ${n.error === null ? "" : x`<p class="banner" role="alert">
              ${n.error}
              <button @click=${() => void t.refresh("goals")}>Retry</button>
            </p>`}
      ${this.saved ? x`<p class="banner success" role="status">Saved.</p>` : ""}
      ${n.loading ? x`<p role="status">Loading…</p>` : x`<h2>Goals</h2>
              ${i.length === 0 ? x`<div class="empty">
                      <p>No goals yet.</p>
                      <p>
                        A goal is something you are saving towards — a trip, a car, a rainy-day
                        fund. Personal goals stay private to you; joint goals are shared with the
                        whole household.
                      </p>
                      <p>
                        <button class="primary" @click=${() => this.openEditor(null)}>
                          Add your first goal
                        </button>
                      </p>
                    </div>` : x`<ul>
                      ${i.map((e) => this.renderGoal(e))}
                    </ul>`}
              <p>
                <button class="primary" @click=${() => this.openEditor(null)}>+ Add goal</button>
              </p>
              ${a.length === 0 ? "" : x`<h2>Archived</h2>
                      <ul>
                        ${a.map((e) => this.renderGoal(e))}
                      </ul>`}`}
      ${this.renderGoalEditor()} ${this.renderContributionDialog()}

      <hp-dialog
        .open=${this.confirmingArchive !== null}
        title="Archive this goal?"
        confirm-label="Archive"
        @dialog-confirm=${() => {
			let e = this.confirmingArchive;
			e !== null && this.archiveGoal(e);
		}}
        @dialog-close=${() => {
			this.confirmingArchive = null, e.dismissDialog("goal-archive");
		}}
      >
        <p>
          The goal moves to the archived list. Its history and contributions stay; you can restore
          it any time.
        </p>
      </hp-dialog>

      <hp-dialog
        .open=${this.confirmingDelete !== null}
        title="Delete this goal?"
        confirm-label="Delete"
        @dialog-confirm=${() => {
			let e = this.confirmingDelete;
			e !== null && this.deleteGoal(e);
		}}
        @dialog-close=${() => {
			this.confirmingDelete = null, e.dismissDialog("goal-delete");
		}}
      >
        <p>
          This removes the goal and all its contributions. Only do this for mistakes — archiving
          keeps the history.
        </p>
      </hp-dialog>
    `;
	}
};
z([k({ attribute: !1 })], X.prototype, "ctx", void 0), z([A()], X.prototype, "form", void 0), z([A()], X.prototype, "editorOpen", void 0), z([A()], X.prototype, "contributionForm", void 0), z([A()], X.prototype, "confirmingArchive", void 0), z([A()], X.prototype, "confirmingDelete", void 0), z([A()], X.prototype, "expandedId", void 0), z([A()], X.prototype, "saving", void 0), z([A()], X.prototype, "saved", void 0), z([A()], X.prototype, "error", void 0), X = z([O("screen-goals")], X);
// src/screens/my-money.ts
function Vt() {
	return {
		id: null,
		revision: 0,
		name: "",
		amountText: "",
		amount: null,
		oneOff: !1,
		frequency: "monthly",
		anchorDate: I(),
		endDate: ""
	};
}
var Z = class extends D {
	constructor(...e) {
		super(...e), this.ctx = null, this.form = Vt(), this.editorOpen = !1, this.confirmingDelete = null, this.confirmingEnd = !1, this.pendingEnd = null, this.error = null, this.saving = !1, this.saved = !1, this.budgetYearly = !1, this.unsubscribe = null;
	}
	static {
		this.styles = o`
    :host {
      display: block;
      max-width: 720px;
    }
    h2 {
      font-size: 1rem;
      font-weight: 600;
      margin: 20px 0 8px;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    li.card {
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 12px;
      padding: 12px;
    }
    .row {
      display: flex;
      align-items: baseline;
      gap: 8px;
      flex-wrap: wrap;
    }
    .row .name {
      font-weight: 500;
      flex: 1;
      min-width: 0;
    }
    .amount {
      font-variant-numeric: tabular-nums;
    }
    .meta {
      font-size: 0.8125rem;
      opacity: 0.7;
      margin-top: 2px;
    }
    .actions {
      display: flex;
      gap: 8px;
      margin-top: 8px;
      flex-wrap: wrap;
    }
    button {
      min-height: 44px;
      padding: 0 14px;
      font: inherit;
      font-size: 0.875rem;
      color: var(--primary-text-color);
      background: transparent;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      cursor: pointer;
    }
    button.primary {
      background: var(--primary-color, #1f6f8b);
      border-color: transparent;
      color: var(--text-primary-color, #fff);
    }
    button.danger {
      color: var(--error-color, #b4436c);
      border-color: var(--error-color, #b4436c);
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 2px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.9375rem;
    }
    th,
    td {
      text-align: left;
      padding: 8px 4px;
      border-bottom: 1px solid var(--divider-color);
    }
    td.num,
    th.num {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .empty {
      padding: 24px;
      text-align: center;
      opacity: 0.75;
      border: 1px dashed var(--divider-color);
      border-radius: 12px;
    }
    .banner {
      margin: 0 0 12px;
      padding: 10px 12px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--error-color, #b4436c) 15%, transparent);
      border: 1px solid var(--error-color, #b4436c);
      font-size: 0.875rem;
    }
    .banner.success {
      background: color-mix(in srgb, var(--success-color, #2a9d8f) 15%, transparent);
      border-color: var(--success-color, #2a9d8f);
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-bottom: 12px;
    }
    .field > label {
      font-size: 0.875rem;
      opacity: 0.75;
    }
    .field input[type="text"],
    .field input[type="date"],
    .field select {
      min-height: 44px;
      font: inherit;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      padding: 8px 12px;
      box-sizing: border-box;
      width: 100%;
    }
    .toggle {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      margin-bottom: 12px;
    }
    .toggle input {
      width: 20px;
      height: 20px;
    }
    .leftover {
      font-size: 1.25rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    .views {
      display: grid;
      gap: 16px;
    }
    @media (min-width: 720px) {
      .views {
        grid-template-columns: 1fr 1fr;
        align-items: start;
      }
    }
    .views h3 {
      font-size: 0.9375rem;
      font-weight: 600;
      margin: 12px 0 4px;
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .toggle-group {
      display: inline-flex;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      overflow: hidden;
    }
    .toggle-group button {
      min-height: 44px;
      padding: 0 12px;
      font-size: 0.8125rem;
      border: none;
      border-radius: 0;
    }
    .toggle-group button[aria-pressed="true"] {
      background: color-mix(in srgb, var(--primary-color, #1f6f8b) 14%, transparent);
      color: var(--primary-color, #1f6f8b);
    }
    .meta {
      font-size: 0.8125rem;
      opacity: 0.75;
      margin: 4px 0;
    }
  `;
	}
	connectedCallback() {
		super.connectedCallback();
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.unsubscribe?.(), this.unsubscribe = null;
	}
	willUpdate(e) {
		e.has("ctx") && this.ctx !== null && this.unsubscribe === null && (this.unsubscribe = this.ctx.store.subscribe(() => this.requestUpdate()));
	}
	updated() {
		U(this.shadowRoot, "income-frequency", this.form.frequency ?? "monthly");
	}
	openEditor(e) {
		this.form = e === null ? Vt() : {
			id: e.id,
			revision: e.revision,
			name: e.name,
			amountText: String(e.amount / 100),
			amount: e.amount,
			oneOff: e.one_off,
			frequency: e.frequency,
			anchorDate: e.anchor_date,
			endDate: ""
		}, this.error = null, this.saved = !1, this.editorOpen = !0, this.ctx?.openDialog("income-editor", () => {
			this.editorOpen = !1;
		});
	}
	closeEditor() {
		this.editorOpen = !1, this.ctx?.dismissDialog("income-editor");
	}
	async saveIncome() {
		let e = this.ctx;
		if (!(e === null || this.saving)) {
			if (this.form.name.trim() === "") this.error = "Give the income a name.";
			else if (this.form.amount === null || this.form.amount <= 0) this.error = "Enter an amount greater than zero.";
			else {
				this.saving = !0, this.error = null;
				try {
					this.form.id === null ? await e.store.api.incomeCreate({
						name: this.form.name.trim(),
						amount: this.form.amount,
						one_off: this.form.oneOff,
						frequency: this.form.oneOff ? null : this.form.frequency,
						anchor_date: this.form.anchorDate
					}) : await e.store.api.incomeUpdate(this.form.id, this.form.revision, {
						name: this.form.name.trim(),
						amount: this.form.amount,
						one_off: this.form.oneOff,
						frequency: this.form.oneOff ? null : this.form.frequency,
						anchor_date: this.form.anchorDate
					}), await e.store.refresh("incomes"), this.closeEditor(), this.saved = !0;
				} catch (e) {
					this.error = e instanceof N && e.code === "conflict" ? "This income changed in another session. Reload and try again." : e instanceof Error ? e.message : "Saving failed.";
				} finally {
					this.saving = !1;
				}
			}
		}
	}
	async endIncome(e) {
		let t = this.ctx;
		if (t !== null) {
			this.confirmingEnd = !1, t.dismissDialog("income-end");
			try {
				await t.store.api.incomeEnd(e.id, I()), await t.store.refresh("incomes");
			} catch (e) {
				this.error = e instanceof Error ? e.message : "Ending the income failed.";
			}
		}
	}
	async deleteIncome(e) {
		let t = this.ctx;
		if (t !== null) {
			this.confirmingDelete = null, t.dismissDialog("income-delete");
			try {
				await t.store.api.incomeDelete(e.id), await t.store.refresh("incomes");
			} catch (e) {
				this.error = e instanceof Error ? e.message : "Deleting failed.";
			}
		}
	}
	summary() {
		let e = this.ctx;
		if (e === null) return x``;
		let t = e.store, n = t.state.session?.member;
		return n == null ? x`` : x`
      <h2>This month</h2>
      <table>
        <tbody>
          <tr>
            <th scope="row">Your shares due</th>
            <td class="num">${L(t.state.entries.reduce((e, t) => e + (t.shares[n.id] ?? 0), 0))}</td>
          </tr>
        </tbody>
      </table>
    `;
	}
	leftOver() {
		let e = this.ctx?.store.state.me;
		if (e == null) return x``;
		let t = this.budgetYearly ? 12 : 1, n = (e) => L(e * t), r = (e, t = !0) => e === 0 ? L(0) : `−${t ? n(e) : L(e)}`, i = [
			{
				label: "Recurring bills",
				value: e.recurring_bill_share * t,
				colour: P.honey
			},
			{
				label: "Planned goals",
				value: e.planned_goals * t,
				colour: P.plum
			},
			e.leftover_monthly >= 0 ? {
				label: "Left over",
				value: e.leftover_monthly * t,
				colour: P.teal
			} : {
				label: "Shortfall",
				value: -e.leftover_monthly * t,
				colour: P.berry
			}
		];
		return x`
      <h2>Left over</h2>
      <p class="meta">Your own figures only — nobody else can see these.</p>
      <div class="views">
        <section aria-label="Budget view">
          <h3>
            Budget
            <span class="toggle-group" role="group" aria-label="Budget basis">
              <button
                aria-pressed=${this.budgetYearly ? "false" : "true"}
                @click=${() => {
			this.budgetYearly = !1;
		}}
              >
                Monthly
              </button>
              <button
                aria-pressed=${this.budgetYearly ? "true" : "false"}
                @click=${() => {
			this.budgetYearly = !0;
		}}
              >
                Yearly
              </button>
            </span>
          </h3>
          <table>
            <tbody>
              <tr>
                <th scope="row">Income (recurring, averaged)</th>
                <td class="num">${n(e.income_monthly)}</td>
              </tr>
              <tr>
                <th scope="row">Recurring bills (your share)</th>
                <td class="num">${r(e.recurring_bill_share)}</td>
              </tr>
              <tr>
                <th scope="row">Planned goal contributions</th>
                <td class="num">${r(e.planned_goals)}</td>
              </tr>
              <tr>
                <th scope="row">Left over per ${this.budgetYearly ? "year" : "month"}</th>
                <td class="num leftover">${n(e.leftover_monthly)}</td>
              </tr>
            </tbody>
          </table>
        </section>
        <section aria-label="This month view">
          <h3>This month</h3>
          <table>
            <tbody>
              <tr>
                <th scope="row">Income (recurring)</th>
                <td class="num">${L(e.income_monthly)}</td>
              </tr>
              <tr>
                <th scope="row">One-off income</th>
                <td class="num">${L(e.one_off_income)}</td>
              </tr>
              <tr>
                <th scope="row">Recurring bills (your share)</th>
                <td class="num">${r(e.recurring_bill_share, !1)}</td>
              </tr>
              <tr>
                <th scope="row">One-off bills (your share)</th>
                <td class="num">${r(e.one_off_bill_share, !1)}</td>
              </tr>
              <tr>
                <th scope="row">Planned goal contributions</th>
                <td class="num">${r(e.planned_goals, !1)}</td>
              </tr>
              <tr>
                <th scope="row">Left over this month</th>
                <td class="num leftover">${L(e.leftover_this_month)}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
      <hp-sankey .income=${e.income_monthly * t} .outflows=${i}></hp-sankey>
      <p class="meta">
        Where the ${this.budgetYearly ? "yearly" : "monthly"} income goes. The two tables above are
        this chart's text alternative.
      </p>
    `;
	}
	render() {
		let e = this.ctx;
		if (e === null) return x`<p>Loading…</p>`;
		let t = e.store, { state: n } = t, r = n.session?.member;
		if (n.session !== null && r === null) return x`
        <div class="empty">
          <p>You are not a HomePot member yet.</p>
          <p>Ask an admin to turn you on in Settings → Members.</p>
        </div>
      `;
		if (r != null && !r.active) return x`<div class="empty"><p>HomePot is turned off for you.</p></div>`;
		let i = n.incomes.filter((e) => e.end_date === null), a = n.incomes.filter((e) => e.end_date !== null);
		return x`
      ${n.error === null ? "" : x`<p class="banner" role="alert">
              ${n.error} <button @click=${() => t.setError(null)}>Dismiss</button>
            </p>`}
      ${this.saved ? x`<p class="banner success" role="status">Saved.</p>` : ""}
      ${this.summary()} ${this.leftOver()}

      <h2>Your income</h2>
      ${i.length === 0 ? x`<div class="empty">
              <p>No income recorded yet.</p>
              <p>
                Adding income unlocks income-proportional bill splits (with your consent) and powers
                the left-over figure.
              </p>
              <p>
                <button class="primary" @click=${() => this.openEditor(null)}>Add income</button>
              </p>
            </div>` : x`<ul>
              ${i.map((e) => this.renderIncome(e))}
            </ul>`}
      <p>
        <button class="primary" @click=${() => this.openEditor(null)}>+ Add income</button>
      </p>

      ${a.length === 0 ? "" : x`<h2>Ended</h2>
              <ul>
                ${a.map((e) => this.renderIncome(e))}
              </ul>`}

      <hp-dialog
        .open=${this.editorOpen}
        title=${this.form.id === null ? "Add income" : "Edit income"}
        confirm-label="Save"
        @dialog-confirm=${() => void this.saveIncome()}
        @dialog-close=${this.closeEditor}
      >
        <div class="field">
          <label for="income-name">Name</label>
          <input
            id="income-name"
            type="text"
            .value=${this.form.name}
            @input=${(e) => {
			this.form = {
				...this.form,
				name: e.target.value
			};
		}}
          />
        </div>
        <hp-money-input
          label="Amount"
          required
          .value=${this.form.amount}
          .frequency=${this.form.oneOff ? null : this.form.frequency}
          @money-change=${(e) => {
			this.form = {
				...this.form,
				amount: e.detail.value,
				amountText: e.detail.value === null ? "" : String(e.detail.value / 100)
			};
		}}
        ></hp-money-input>
        <div class="toggle">
          <input
            id="income-oneoff"
            type="checkbox"
            .checked=${this.form.oneOff}
            @change=${(e) => {
			this.form = {
				...this.form,
				oneOff: e.target.checked,
				frequency: this.form.frequency ?? "monthly"
			};
		}}
          />
          <label for="income-oneoff">One-off (a bonus, for example)</label>
        </div>
        ${this.form.oneOff ? "" : x`<div class="field">
                <label for="income-frequency">Repeats</label>
                <select
                  id="income-frequency"
                  @change=${(e) => {
			this.form = {
				...this.form,
				frequency: e.target.value
			};
		}}
                >
                  ${Qe.map((e) => x`<option value=${e.name}>${e.label}</option>`)}
                </select>
              </div>`}
        <div class="field">
          <label for="income-anchor">Starts on</label>
          <input
            id="income-anchor"
            type="date"
            .value=${this.form.anchorDate}
            @change=${(e) => {
			this.form = {
				...this.form,
				anchorDate: e.target.value
			};
		}}
          />
        </div>
        ${this.form.id === null ? "" : x`<p>
                Changing the amount keeps history: the old figure stays on record until today, and a
                new record starts.
              </p>`}
      </hp-dialog>

      <hp-dialog
        .open=${this.confirmingEnd}
        title="End this income?"
        confirm-label="End it"
        @dialog-confirm=${() => {
			let e = this.pendingEnd;
			this.confirmingEnd = !1, e !== null && this.endIncome(e);
		}}
        @dialog-close=${() => {
			this.confirmingEnd = !1, this.pendingEnd = null, e.dismissDialog("income-end");
		}}
      >
        <p>History is kept: past months keep the figure that was in force then.</p>
      </hp-dialog>

      <hp-dialog
        .open=${this.confirmingDelete !== null}
        title="Delete this income?"
        confirm-label="Delete"
        @dialog-confirm=${() => {
			let e = this.confirmingDelete;
			e !== null && this.deleteIncome(e);
		}}
        @dialog-close=${() => {
			this.confirmingDelete = null, e.dismissDialog("income-delete");
		}}
      >
        <p>This removes the record entirely. Only do this for mistakes.</p>
      </hp-dialog>
    `;
	}
	renderIncome(e) {
		let t = e.one_off ? "one-off" : (e.frequency ?? "").replace(/_/g, " "), n = this.ctx;
		return x`
      <li class="card">
        <div class="row">
          <span class="name">${e.name}</span>
          <span class="amount">${L(e.amount)}</span>
        </div>
        <div class="meta">
          ${t} · from ${e.anchor_date}
          ${e.end_date === null ? "" : ` · ended ${e.end_date}`}
        </div>
        ${e.end_date === null && n !== null ? x`<div class="actions">
                <button @click=${() => this.openEditor(e)}>Edit</button>
                <button
                  @click=${() => {
			this.pendingEnd = e, this.confirmingEnd = !0, n.openDialog("income-end", () => {
				this.confirmingEnd = !1, this.pendingEnd = null;
			});
		}}
                >
                  End
                </button>
                <button
                  class="danger"
                  @click=${() => {
			this.confirmingDelete = e, n.openDialog("income-delete", () => {
				this.confirmingDelete = null;
			});
		}}
                >
                  Delete
                </button>
              </div>` : ""}
      </li>
    `;
	}
};
z([k({ attribute: !1 })], Z.prototype, "ctx", void 0), z([A()], Z.prototype, "form", void 0), z([A()], Z.prototype, "editorOpen", void 0), z([A()], Z.prototype, "confirmingDelete", void 0), z([A()], Z.prototype, "confirmingEnd", void 0), z([A()], Z.prototype, "error", void 0), z([A()], Z.prototype, "saving", void 0), z([A()], Z.prototype, "saved", void 0), z([A()], Z.prototype, "budgetYearly", void 0), Z = z([O("screen-my-money")], Z);
// src/charts/pot.ts
var Ht = {
	x: 52,
	y: 42,
	width: 96,
	height: 188
}, Ut = "M 44 34 H 156 V 230 Q 156 246 140 246 H 60 Q 44 246 44 230 Z", Wt = class extends D {
	constructor(...e) {
		super(...e), this.categories = [], this.total = 0;
	}
	static {
		this.styles = o`
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: auto;
      max-height: 320px;
    }
  `;
	}
	render() {
		let e = this.categories.filter((e) => e.total > 0), t = lt(e.map((e) => ({ total: e.total })), Ht), n = [];
		e.forEach((e, r) => {
			let i = t[r];
			i !== void 0 && n.push({
				category: e.category,
				layer: i
			});
		});
		let r = this.total > 0 ? `The pot: ${L(this.total)} in bills this month.` : "The pot: no bills this month.";
		return x`
      <svg viewBox="0 0 200 260" role="img" aria-label=${r}>
        <title>${r}</title>
        ${n.map((e) => S`
            <g>
              <title>${e.category}: ${L(e.layer.total)}</title>
              <rect
                x=${Ht.x}
                y=${e.layer.y}
                width=${Ht.width}
                height=${e.layer.height}
                fill=${F(e.category)}
                opacity="0.85"
              ></rect>
            </g>
          `)}
        <path
          d=${Ut}
          fill="none"
          stroke="var(--divider-color)"
          stroke-width="3"
          stroke-linejoin="round"
        ></path>
        <rect
          x="36"
          y="12"
          width="128"
          height="22"
          rx="9"
          fill="var(--card-background-color)"
          stroke="var(--divider-color)"
          stroke-width="3"
        ></rect>
      </svg>
    `;
	}
};
z([k({ type: Array })], Wt.prototype, "categories", void 0), z([k({ type: Number })], Wt.prototype, "total", void 0), Wt = z([O("hp-pot")], Wt);
// src/screens/overview.ts
var Gt = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December"
], Kt = class extends D {
	constructor(...e) {
		super(...e), this.ctx = null, this.unsubscribe = null;
	}
	static {
		this.styles = o`
    :host {
      display: block;
    }
    .grid {
      display: grid;
      gap: 16px;
    }
    @media (min-width: 900px) {
      .grid {
        grid-template-columns: 1fr 1fr;
        align-items: start;
      }
    }
    .card {
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 12px;
      padding: 16px;
    }
    .card hp-donut {
      max-width: 280px;
      margin: 0 auto;
    }
    h2 {
      font-size: 1rem;
      font-weight: 600;
      margin: 0 0 12px;
    }
    .pot-figure {
      text-align: center;
      margin: 8px 0 0;
    }
    .pot-figure .big {
      font-size: 1.5rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    .pot-figure .sub {
      font-size: 0.875rem;
      opacity: 0.8;
      margin-top: 2px;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    li.row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 12px;
      border: 1px solid var(--divider-color);
      border-radius: 10px;
      min-height: 44px;
      box-sizing: border-box;
    }
    li.row .name {
      flex: 1;
      min-width: 0;
      font-weight: 500;
    }
    li.row .meta {
      font-size: 0.8125rem;
      opacity: 0.75;
      font-variant-numeric: tabular-nums;
    }
    .badge {
      font-size: 0.75rem;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid var(--divider-color);
      white-space: nowrap;
    }
    .badge.overdue {
      color: var(--error-color, #b4436c);
      border-color: var(--error-color, #b4436c);
    }
    .badge.soon {
      color: var(--warning-color, #c77f1a);
      border-color: var(--warning-color, #c77f1a);
    }
    .review {
      border-color: var(--warning-color, #c77f1a);
    }
    .rings {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
    }
    .rings figure {
      margin: 0;
      width: 104px;
      text-align: center;
    }
    .rings figcaption {
      font-size: 0.8125rem;
      margin-top: 4px;
      overflow-wrap: anywhere;
    }
    .rings button {
      all: unset;
      cursor: pointer;
      display: block;
      border-radius: 50%;
    }
    .rings button:focus-visible {
      outline: 2px solid var(--primary-color, #2a7d99);
      outline-offset: 2px;
    }
    .legend {
      list-style: none;
      margin: 12px 0 0;
      padding: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      font-size: 0.8125rem;
    }
    .legend .swatch {
      display: inline-block;
      width: 12px;
      height: 12px;
      border-radius: 3px;
      margin-right: 6px;
      vertical-align: -1px;
    }
    details {
      margin-top: 12px;
      font-size: 0.875rem;
    }
    summary {
      cursor: pointer;
      min-height: 44px;
      line-height: 44px;
    }
    table {
      border-collapse: collapse;
      width: 100%;
      font-variant-numeric: tabular-nums;
    }
    th,
    td {
      text-align: left;
      padding: 6px 8px;
      border-bottom: 1px solid var(--divider-color);
    }
    td.num,
    th.num {
      text-align: right;
    }
    .empty {
      text-align: center;
      padding: 24px 8px;
      opacity: 0.85;
    }
    button.link {
      font: inherit;
      min-height: 44px;
      padding: 0 14px;
      color: var(--primary-text-color);
      background: transparent;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      cursor: pointer;
    }
    .banner {
      margin: 0 0 12px;
      padding: 10px 12px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--error-color, #b4436c) 15%, transparent);
      border: 1px solid var(--error-color, #b4436c);
      font-size: 0.875rem;
    }
  `;
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.unsubscribe?.(), this.unsubscribe = null;
	}
	willUpdate(e) {
		e.has("ctx") && this.ctx !== null && this.unsubscribe === null && (this.unsubscribe = this.ctx.store.subscribe(() => this.requestUpdate()));
	}
	renderEntry(e, t) {
		let n = e.shares[t] ?? 0, r;
		return r = e.due_date < I() ? x`<span class="badge overdue">Overdue</span>` : e.due_date <= Ye(7) ? x`<span class="badge soon">Due soon</span>` : x`<span class="badge">Due</span>`, x`
      <li class="row">
        <span class="name">${e.name}</span>
        <span class="meta">${e.due_date}</span>
        <span class="meta">${L(n)}</span>
        ${r}
      </li>
    `;
	}
	renderRing(e) {
		let t = e.target > 0 ? e.saved / e.target : 0, n = e.overdue ? P.berry : P.teal;
		return x`
      <figure>
        <button
          aria-label=${`${e.name}: ${Math.round(t * 100)}% saved. Open Goals.`}
          @click=${() => this.ctx?.navigate("/homepot/goals")}
        >
          <hp-ring .fraction=${t} .colour=${n}></hp-ring>
        </button>
        <figcaption>${e.name}</figcaption>
      </figure>
    `;
	}
	render() {
		let e = this.ctx;
		if (e === null) return x`<p>Loading…</p>`;
		let { store: t } = e, { state: n } = t, r = n.session;
		if (r !== null && r.member === null) return x`
        <div class="empty">
          <p>You are not a HomePot member yet.</p>
          <p>Ask an admin to turn you on in Settings → Members.</p>
        </div>
      `;
		if (r !== null && r.member !== null && !r.member.active) return x`<div class="empty"><p>HomePot is turned off for you.</p></div>`;
		let i = n.pot, a = r?.member?.id ?? "", o = i === null ? "This month" : `${Gt[i.month - 1]} ${i.year}`, s = [...n.entries].sort((e, t) => e.due_date.localeCompare(t.due_date)), c = n.goals.filter((e) => !e.archived), l = i?.categories ?? [], u = [...new Set(n.trends.flatMap((e) => Object.keys(e.by_category)))].sort();
		return x`
      ${n.error === null ? "" : x`<p class="banner" role="alert">
              ${n.error}
              <button @click=${() => void t.refresh("all")}>Retry</button>
            </p>`}
      ${n.loading && i === null ? x`<p role="status">Loading…</p>` : x`<div class="grid">
              <section class="card" aria-label="The pot">
                <h2>The pot — ${o}</h2>
                <hp-pot .categories=${l} .total=${i?.total ?? 0}></hp-pot>
                <p class="pot-figure">
                  <span class="big">${L(i?.total ?? 0)}</span>
                  <span class="sub">total bills this month</span>
                </p>
                ${i !== null && i.total > 0 ? x`<details>
                        <summary>Table view</summary>
                        <table>
                          <thead>
                            <tr>
                              <th scope="col">Category</th>
                              <th scope="col" class="num">Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            ${i.categories.map((e) => x`<tr>
                                  <td>${e.category}</td>
                                  <td class="num">${L(e.total)}</td>
                                </tr>`)}
                          </tbody>
                        </table>
                      </details>` : x`<div class="empty">
                        <p>No bills this month.</p>
                        <p>
                          <button class="link" @click=${() => e.navigate("/homepot/bills/new")}>
                            Add a bill
                          </button>
                        </p>
                      </div>`}
              </section>

              <section class="card" aria-label="Due this month">
                <h2>Due — ${o}</h2>
                ${s.length === 0 ? x`<div class="empty"><p>No entries this month.</p></div>` : x`<ul>
                        ${s.map((e) => this.renderEntry(e, a))}
                      </ul>`}
                <p>
                  <button class="link" @click=${() => e.navigate("/homepot/calendar")}>
                    Open the calendar
                  </button>
                </p>
              </section>

              ${i !== null && i.needs_review.length > 0 ? x`<section class="card review" aria-label="Needs review">
                      <h2>Needs review</h2>
                      <ul>
                        ${i.needs_review.map((e) => x`<li class="row">
                              <span class="name">${e.name}</span>
                              <span class="badge soon">Check split</span>
                            </li>`)}
                      </ul>
                      <p class="meta">
                        These bills need their split checked: an income split with no recorded
                        income fell back to an equal split, and a percent or amount split with a
                        turned-off member cannot be shared out automatically. Adjust the split in
                        Bills.
                      </p>
                    </section>` : ""}
              ${c.length > 0 ? x`<section class="card" aria-label="Goal progress">
                      <h2>Goals</h2>
                      <div class="rings">${c.map((e) => this.renderRing(e))}</div>
                    </section>` : ""}

              <section class="card" aria-label="Spending by category">
                <h2>By category</h2>
                <hp-donut
                  .categories=${l.map((e) => e.category)}
                  .values=${l.map((e) => e.total)}
                ></hp-donut>
                ${l.length > 0 ? x`<ul class="legend">
                        ${l.map((e) => x`<li>
                              <span
                                class="swatch"
                                style="background:${F(e.category)}"
                              ></span>
                              ${e.category} · ${L(e.total)}
                            </li>`)}
                      </ul>` : x`<div class="empty"><p>No categories yet.</p></div>`}
              </section>

              <section class="card" aria-label="Last twelve months">
                <h2>Last 12 months</h2>
                <hp-stacked-bars
                  .months=${n.trends}
                  .categories=${u}
                ></hp-stacked-bars>
                ${u.length > 0 ? x`<ul class="legend">
                        ${u.map((e) => x`<li>
                              <span
                                class="swatch"
                                style="background:${F(e)}"
                              ></span>
                              ${e}
                            </li>`)}
                      </ul>` : ""}
                <details>
                  <summary>Table view</summary>
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Month</th>
                        <th scope="col" class="num">Total</th>
                        <th scope="col">By category</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${n.trends.map((e) => {
			let t = Object.entries(e.by_category).map(([e, t]) => `${e} ${L(t)}`).join(", ");
			return x`<tr>
                          <td>${Gt[e.month - 1]} ${e.year}</td>
                          <td class="num">${L(e.total)}</td>
                          <td>${t}</td>
                        </tr>`;
		})}
                    </tbody>
                  </table>
                </details>
              </section>
            </div>`}
    `;
	}
};
z([k({ attribute: !1 })], Kt.prototype, "ctx", void 0), Kt = z([O("screen-overview")], Kt);
// src/screens/settings.ts
var qt = [
	"#e63946",
	"#f4a261",
	"#2a9d8f",
	"#457b9d",
	"#9b5de5",
	"#00bbf9",
	"#f15bb5",
	"#00f5d4"
], Jt = "ERASE", Q = class extends D {
	constructor(...e) {
		super(...e), this.ctx = null, this.displayName = "", this.colour = qt[0], this.shareIncome = !1, this.remindDays = 3, this.remindTime = "09:00", this.notifyTarget = null, this.notifyTargets = [], this.publishSensors = null, this.initialised = !1, this.saving = !1, this.saved = !1, this.error = null, this.candidates = [], this.fullMembers = [], this.pendingToggle = null, this.confirmingErase = null, this.confirmingEraseAll = !1, this.erasePhrase = "", this.erased = !1, this.unsubscribe = null;
	}
	static {
		this.styles = o`
    :host {
      display: block;
      max-width: 640px;
    }
    section {
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 16px;
    }
    h2 {
      font-size: 1rem;
      font-weight: 600;
      margin: 0 0 12px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-bottom: 12px;
    }
    .field > label {
      font-size: 0.875rem;
      opacity: 0.75;
    }
    .field input[type="text"],
    .field input[type="number"],
    .field input[type="time"],
    .field select {
      min-height: 44px;
      font: inherit;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      padding: 8px 12px;
      box-sizing: border-box;
      width: 100%;
    }
    .field input:focus-visible,
    .field select:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 1px;
    }
    .swatches {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .swatch {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: 3px solid transparent;
      cursor: pointer;
      padding: 0;
    }
    .swatch[aria-pressed="true"] {
      border-color: var(--primary-text-color);
    }
    .swatch:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 2px;
    }
    .consent {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      min-height: 44px;
      margin-bottom: 8px;
    }
    .consent input {
      width: 22px;
      height: 22px;
      margin-top: 2px;
      flex: none;
    }
    .consent .warning {
      font-size: 0.8125rem;
      opacity: 0.8;
      margin: 4px 0 0;
    }
    button {
      min-height: 44px;
      padding: 0 16px;
      font: inherit;
      border-radius: 8px;
      border: 1px solid var(--divider-color);
      background: transparent;
      color: var(--primary-text-color);
      cursor: pointer;
    }
    button.primary {
      background: var(--primary-color, #1f6f8b);
      border-color: transparent;
      color: var(--text-primary-color, #fff);
    }
    button.danger {
      color: var(--error-color, #b4436c);
      border-color: var(--error-color, #b4436c);
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 2px;
    }
    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 16px;
    }
    .banner {
      margin: 0 0 12px;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 0.875rem;
    }
    .banner.error {
      background: color-mix(in srgb, var(--error-color, #b4436c) 15%, transparent);
      border: 1px solid var(--error-color, #b4436c);
    }
    .banner.success {
      background: color-mix(in srgb, var(--success-color, #2a9d8f) 15%, transparent);
      border: 1px solid var(--success-color, #2a9d8f);
    }
    ul.members {
      list-style: none;
      margin: 0 0 12px;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    ul.members li {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 44px;
      padding: 8px 10px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      flex-wrap: wrap;
    }
    ul.members .dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      flex: none;
    }
    ul.members .who {
      flex: 1;
      min-width: 0;
    }
    .off {
      opacity: 0.6;
    }
    .empty {
      padding: 16px;
      text-align: center;
      opacity: 0.75;
      border: 1px dashed var(--divider-color);
      border-radius: 12px;
    }
    ul.affected {
      margin: 8px 0;
      padding-left: 20px;
    }
  `;
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.unsubscribe?.(), this.unsubscribe = null;
	}
	willUpdate(e) {
		e.has("ctx") && this.ctx !== null && (this.unsubscribe === null && (this.unsubscribe = this.ctx.store.subscribe(() => this.onStore())), this.onStore());
	}
	updated() {
		U(this.shadowRoot, "set-notify-target", this.notifyTarget ?? "");
	}
	onStore() {
		let e = this.ctx?.store;
		if (e === void 0) return;
		let t = e.state.session?.member;
		t != null && !this.initialised && (this.displayName = t.display_name, this.colour = t.colour, this.shareIncome = t.share_income_for_splits, this.notifyTarget = t.notify_target, this.remindDays = t.remind_days_before, this.remindTime = t.remind_time, this.initialised = !0), t != null && e.api.notifyTargets().then((e) => {
			this.notifyTargets = e.targets ?? [];
		}).catch(() => {});
		let n = e.state.session;
		n !== null && n.is_admin && (e.api.candidates().then((e) => {
			this.candidates = e.candidates;
		}).catch(() => {
			this.candidates = [];
		}), e.api.membersList().then((e) => {
			this.fullMembers = (e.members ?? []).filter((e) => e !== null);
		}).catch(() => {
			this.fullMembers = [];
		}), e.api.settingsGet().then((e) => {
			this.publishSensors = e.publish_sensors;
		}).catch(() => {
			this.publishSensors = null;
		}));
	}
	async saveProfile() {
		let e = this.ctx;
		if (!(e === null || this.saving)) {
			this.saving = !0, this.error = null, this.saved = !1;
			try {
				await e.store.api.updateProfile({
					display_name: this.displayName.trim(),
					colour: this.colour,
					share_income_for_splits: this.shareIncome,
					notify_target: this.notifyTarget,
					remind_days_before: this.remindDays,
					remind_time: this.remindTime
				}), await e.store.refresh("members"), this.saved = !0;
			} catch (e) {
				this.error = e instanceof Error ? e.message : "Saving failed.";
			} finally {
				this.saving = !1;
			}
		}
	}
	async toggleSensors(e) {
		let t = this.ctx;
		if (t !== null) {
			this.publishSensors = e;
			try {
				await t.store.api.settingsUpdate(e);
			} catch (t) {
				this.publishSensors = !e, this.error = t instanceof N ? t.message : "Updating the sensors failed.";
			}
		}
	}
	askEraseAll() {
		this.erasePhrase = "", this.confirmingEraseAll = !0, this.ctx?.openDialog("erase-all", () => {
			this.confirmingEraseAll = !1, this.erasePhrase = "";
		});
	}
	async eraseAll() {
		let e = this.ctx;
		if (e !== null && this.erasePhrase === Jt) {
			this.confirmingEraseAll = !1, e.dismissDialog("erase-all");
			try {
				await e.store.api.settingsEraseAll(), await e.store.refresh("all"), this.initialised = !1, this.erased = !0;
			} catch (e) {
				this.error = e instanceof N ? e.message : "Erasing failed.";
			}
		}
	}
	affectedBillNames(e) {
		let t = this.ctx?.store;
		if (t === void 0) return [];
		let n = t.state.entries, r = /* @__PURE__ */ new Set();
		for (let n of t.state.bills) n.split.participants.includes(e) && r.add(n.name);
		for (let t of n) t.shares[e] !== void 0 && r.add(t.name);
		return [...r].sort();
	}
	affectedGoalNames(e) {
		let t = this.ctx?.store;
		return t === void 0 ? [] : t.state.goals.filter((t) => t.type === "joint" && t.split.participants.includes(e)).map((e) => e.name).sort();
	}
	askToggle(e, t) {
		this.pendingToggle = {
			...e,
			turningOff: t,
			affectedBills: t ? this.affectedBillNames(e.memberId) : [],
			affectedGoals: t ? this.affectedGoalNames(e.memberId) : []
		}, this.ctx?.openDialog("member-toggle", () => {
			this.pendingToggle = null;
		});
	}
	async confirmToggle() {
		let e = this.ctx, t = this.pendingToggle;
		if (this.pendingToggle = null, e?.dismissDialog("member-toggle"), e !== null && t !== null) try {
			await e.store.api.setActive(t.haUserId, !t.turningOff), await this.afterMemberChange();
		} catch (e) {
			this.error = e instanceof N ? e.message : "Updating the member failed.";
		}
	}
	async afterMemberChange() {
		let e = this.ctx;
		if (e !== null) {
			await e.store.refresh("members");
			try {
				let [t, n] = await Promise.all([e.store.api.candidates(), e.store.api.membersList()]);
				this.candidates = t.candidates, this.fullMembers = (n.members ?? []).filter((e) => e !== null);
			} catch {}
		}
	}
	async erase(e) {
		let t = this.ctx;
		if (t !== null) {
			this.confirmingErase = null, t.dismissDialog("member-erase");
			try {
				await t.store.api.eraseMember(e.id), await this.afterMemberChange();
			} catch (e) {
				this.error = e instanceof N ? e.message : "Erasing failed.";
			}
		}
	}
	render() {
		let e = this.ctx;
		if (e === null) return x`<p>Loading…</p>`;
		let t = e.store.state.session, n = t?.member ?? null;
		return x`
      ${this.error === null ? "" : x`<p class="banner error" role="alert">${this.error}</p>`}
      ${this.saved ? x`<p class="banner success" role="status">Saved.</p>` : ""}
      ${this.erased ? x`<p class="banner success" role="status">All HomePot data erased.</p>` : ""}
      ${n === null ? x`<section>
              <h2>You</h2>
              <p>
                You are not a HomePot member.
                ${t?.is_admin === !0 ? "Enable members below to get started." : "Ask an admin to turn you on in their Settings → Members."}
              </p>
            </section>` : this.renderProfile(n)}
      ${t?.is_admin === !0 ? this.renderAdmin() : ""}

      <hp-dialog
        .open=${this.pendingToggle !== null}
        title=${this.pendingToggle?.turningOff === !0 ? "Turn this member off?" : "Turn this member on?"}
        confirm-label=${this.pendingToggle?.turningOff === !0 ? "Turn off" : "Turn on"}
        @dialog-confirm=${() => void this.confirmToggle()}
        @dialog-close=${() => {
			this.pendingToggle = null, e.dismissDialog("member-toggle");
		}}
      >
        ${this.pendingToggle?.turningOff === !0 ? x`<p>
                  Their data is kept and they disappear from pickers. Equal and income splits
                  recalculate among the others; percent and amount splits are flagged "Needs review"
                  until fixed.
                </p>
                ${this.pendingToggle.affectedBills.length === 0 && this.pendingToggle.affectedGoals.length === 0 ? x`<p>No bills or joint goals involve them right now.</p>` : x`
                        ${this.pendingToggle.affectedBills.length === 0 ? "" : x`<p>Bills affected:</p>
                                <ul class="affected">
                                  ${this.pendingToggle.affectedBills.map((e) => x`<li>${e}</li>`)}
                                </ul>`}
                        ${this.pendingToggle.affectedGoals.length === 0 ? "" : x`<p>Joint goals affected:</p>
                                <ul class="affected">
                                  ${this.pendingToggle.affectedGoals.map((e) => x`<li>${e}</li>`)}
                                </ul>`}
                      `}` : x`<p>They become an active member immediately and keep any data they had.</p>`}
      </hp-dialog>

      <hp-dialog
        .open=${this.confirmingErase !== null}
        title="Erase this member?"
        confirm-label="Erase"
        @dialog-confirm=${() => {
			let e = this.confirmingErase;
			e !== null && this.erase(e);
		}}
        @dialog-close=${() => {
			this.confirmingErase = null, e.dismissDialog("member-erase");
		}}
      >
        <p>
          This removes the member's profile and private data. Their past shares in history stay. To
          keep the data but hide them, turn them off instead.
        </p>
      </hp-dialog>

      <hp-dialog
        .open=${this.confirmingEraseAll}
        title="Erase all data?"
        @dialog-close=${() => {
			this.confirmingEraseAll = !1, this.erasePhrase = "", e.dismissDialog("erase-all");
		}}
      >
        <p>
          This deletes every HomePot record — members, incomes, bills, entries, goals, contributions
          and reminder history — and turns the published sensors back off. Removing the integration
          keeps the data; this is the only way to delete it.
        </p>
        <div class="field">
          <label for="erase-phrase">Type ${Jt} to confirm</label>
          <input
            id="erase-phrase"
            type="text"
            autocomplete="off"
            .value=${this.erasePhrase}
            @input=${(e) => {
			this.erasePhrase = e.target.value;
		}}
          />
        </div>
        <div class="dialog-actions">
          <button
            @click=${() => {
			this.confirmingEraseAll = !1, this.erasePhrase = "", e.dismissDialog("erase-all");
		}}
          >
            Cancel
          </button>
          <button
            class="danger"
            ?disabled=${this.erasePhrase !== Jt}
            @click=${() => void this.eraseAll()}
          >
            Erase everything
          </button>
        </div>
      </hp-dialog>
    `;
	}
	renderProfile(e) {
		return x`
      <section>
        <h2>Your profile</h2>
        ${e.active ? "" : x`<p class="banner error" role="status">
                HomePot is turned off for you. An admin can turn you back on.
              </p>`}
        <div class="field">
          <label for="set-name">Display name</label>
          <input
            id="set-name"
            type="text"
            .value=${this.displayName}
            @input=${(e) => {
			this.displayName = e.target.value, this.saved = !1;
		}}
          />
        </div>
        <div class="field">
          <label id="colour-label">Colour</label>
          <div class="swatches" role="group" aria-labelledby="colour-label">
            ${qt.map((e) => x`
                <button
                  class="swatch"
                  style="background:${e}"
                  aria-label=${`Colour ${e}`}
                  aria-pressed=${this.colour === e ? "true" : "false"}
                  @click=${() => {
			this.colour = e, this.saved = !1;
		}}
                ></button>
              `)}
          </div>
        </div>
        <div class="consent">
          <input
            id="set-income"
            type="checkbox"
            .checked=${this.shareIncome}
            @change=${(e) => {
			this.shareIncome = e.target.checked, this.saved = !1;
		}}
          />
          <div>
            <label for="set-income">Use my income for proportional splits</label>
            <p class="warning">
              Others in a proportional split can work out your income from your share.
            </p>
          </div>
        </div>
        <div class="field">
          <label for="set-remind-days">Remind me this many days before a bill is due</label>
          <input
            id="set-remind-days"
            type="number"
            min="0"
            max="14"
            .value=${String(this.remindDays)}
            @input=${(e) => {
			let t = Number(e.target.value);
			this.remindDays = Number.isFinite(t) ? Math.min(14, Math.max(0, Math.round(t))) : 0, this.saved = !1;
		}}
          />
        </div>
        <div class="field">
          <label for="set-remind-time">Remind me at</label>
          <input
            id="set-remind-time"
            type="time"
            .value=${this.remindTime}
            @change=${(e) => {
			this.remindTime = e.target.value, this.saved = !1;
		}}
          />
        </div>
        <div class="field">
          <label for="set-notify-target">Send bill reminders to</label>
          <select
            id="set-notify-target"
            @change=${(e) => {
			let t = e.target.value;
			this.notifyTarget = t === "" ? null : t, this.saved = !1;
		}}
          >
            <option value="">No reminders</option>
            ${this.notifyTarget !== null && !this.notifyTargets.some((e) => e.id === this.notifyTarget) ? x`<option value=${this.notifyTarget}>
                    ${this.notifyTarget} (no longer available)
                  </option>` : ""}
            ${this.notifyTargets.map((e) => x`<option value=${e.id}>${e.name}</option>`)}
          </select>
          <p class="warning" style="font-size: 0.8125rem; opacity: 0.8; margin: 4px 0 0">
            Reminders name the bill and its due date — never amounts or anyone's income.
          </p>
        </div>
        <button class="primary" ?disabled=${this.saving} @click=${() => void this.saveProfile()}>
          ${this.saving ? "Saving…" : "Save profile"}
        </button>
      </section>
    `;
	}
	renderAdmin() {
		return x`
      <section>
        <h2>Members</h2>
        ${this.fullMembers.length === 0 ? x`<div class="empty"><p>No members yet — enable someone below.</p></div>` : x`<ul class="members">
                ${this.fullMembers.map((e) => x`
                    <li class=${e.active ? "" : "off"}>
                      <span
                        class="dot"
                        style="background:${e.colour}"
                        aria-hidden="true"
                      ></span>
                      <span class="who">
                        ${e.display_name}${e.active ? "" : " (turned off)"}
                      </span>
                      <button
                        @click=${() => this.askToggle({
			memberId: e.id,
			haUserId: e.ha_user_id,
			displayName: e.display_name
		}, e.active)}
                      >
                        ${e.active ? "Turn off" : "Turn on"}
                      </button>
                      <button
                        class="danger"
                        @click=${() => {
			this.confirmingErase = e, this.ctx?.openDialog("member-erase", () => {
				this.confirmingErase = null;
			});
		}}
                      >
                        Erase
                      </button>
                    </li>
                  `)}
              </ul>`}
        <h2>Potential members</h2>
        ${this.candidates.length === 0 ? x`<p>Everyone on this Home Assistant instance is already a member.</p>` : x`<ul class="members">
                ${this.candidates.map((e) => x`
                    <li>
                      <span class="who">${e.name}</span>
                      <button
                        class="primary"
                        @click=${() => this.askToggle({
			memberId: "",
			haUserId: e.ha_user_id,
			displayName: e.name
		}, !1)}
                      >
                        Enable
                      </button>
                    </li>
                  `)}
              </ul>`}
      </section>

      <section>
        <h2>Sensors</h2>
        <div class="consent">
          <input
            id="set-publish-sensors"
            type="checkbox"
            .checked=${this.publishSensors === !0}
            ?disabled=${this.publishSensors === null}
            @change=${(e) => void this.toggleSensors(e.target.checked)}
          />
          <div>
            <label for="set-publish-sensors">Publish household sensors</label>
            <p class="warning">
              Turning this on creates Home Assistant sensor entities — monthly and yearly bills
              totals, the next bill due, and one progress sensor per joint goal. Every Home
              Assistant user can see them; no personal data is published. Turning it off removes the
              entities.
            </p>
          </div>
        </div>
      </section>

      <section>
        <h2>Danger zone</h2>
        <p class="warning" style="font-size: 0.875rem; margin: 0 0 12px">
          Erasing deletes every HomePot record for good. Removing the integration keeps the data;
          this is the only way to delete it.
        </p>
        <button class="danger" @click=${() => this.askEraseAll()}>Erase all data</button>
      </section>
    `;
	}
};
z([k({ attribute: !1 })], Q.prototype, "ctx", void 0), z([A()], Q.prototype, "displayName", void 0), z([A()], Q.prototype, "colour", void 0), z([A()], Q.prototype, "shareIncome", void 0), z([A()], Q.prototype, "remindDays", void 0), z([A()], Q.prototype, "remindTime", void 0), z([A()], Q.prototype, "notifyTarget", void 0), z([A()], Q.prototype, "notifyTargets", void 0), z([A()], Q.prototype, "publishSensors", void 0), z([A()], Q.prototype, "initialised", void 0), z([A()], Q.prototype, "saving", void 0), z([A()], Q.prototype, "saved", void 0), z([A()], Q.prototype, "error", void 0), z([A()], Q.prototype, "candidates", void 0), z([A()], Q.prototype, "fullMembers", void 0), z([A()], Q.prototype, "pendingToggle", void 0), z([A()], Q.prototype, "confirmingErase", void 0), z([A()], Q.prototype, "confirmingEraseAll", void 0), z([A()], Q.prototype, "erasePhrase", void 0), z([A()], Q.prototype, "erased", void 0), Q = z([O("screen-settings")], Q);
// src/homepot-panel.ts
var Yt = {
	overview: "HomePot",
	bills: "Bills",
	"bill-edit": "Bill",
	calendar: "Calendar",
	money: "My money",
	settings: "Settings",
	goals: "Goals",
	"not-found": "HomePot"
}, Xt = [
	{
		screen: "overview",
		label: "Overview",
		icon: "⌂"
	},
	{
		screen: "bills",
		label: "Bills",
		icon: "▤"
	},
	{
		screen: "calendar",
		label: "Calendar",
		icon: "▦"
	},
	{
		screen: "goals",
		label: "Goals",
		icon: "◎"
	},
	{
		screen: "money",
		label: "My money",
		icon: "£"
	}
], $ = class extends D {
	constructor(...e) {
		super(...e), this.hass = null, this.narrow = !1, this.route = null, this.store = null, this.currentPath = M("overview"), this.optionsOpen = !1, this.offline = !1, this.navStack = [], this.dialogStack = [], this.dialogClosers = /* @__PURE__ */ new Map(), this.onPopState = () => this.syncFromLocation(), this.onLocationChanged = () => this.syncFromLocation(), this.onOnline = () => {
			this.offline = !1;
		}, this.onOffline = () => {
			this.offline = !0;
		};
	}
	static {
		this.styles = o`
    :host {
      display: block;
      min-height: 100vh;
      color: var(--primary-text-color);
      font-family: var(--mdc-typography-body1-font-family, inherit);
      font-variant-numeric: tabular-nums;
      background: var(--primary-background-color);
    }
    .layout {
      display: flex;
      min-height: 100vh;
      box-sizing: border-box;
    }
    /* Wide: side rail; narrow: bottom bar (plan §5). */
    nav.rail {
      display: none;
    }
    nav.bar {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      display: flex;
      justify-content: space-around;
      background: var(--card-background-color);
      border-top: 1px solid var(--divider-color);
      padding: 4px 0 calc(4px + env(safe-area-inset-bottom, 0px));
      z-index: 10;
    }
    :host([narrow]) nav.bar {
      display: flex;
    }
    :host([narrow]) nav.rail {
      display: none;
    }
    :host(:not([narrow])) nav.rail {
      display: flex;
      flex-direction: column;
      gap: 4px;
      width: 200px;
      flex: none;
      padding: 16px 8px;
      box-sizing: border-box;
      border-right: 1px solid var(--divider-color);
      background: var(--card-background-color);
      position: sticky;
      top: 0;
      height: 100vh;
    }
    :host(:not([narrow])) nav.bar {
      display: none;
    }
    nav button {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 44px;
      padding: 0 12px;
      font: inherit;
      font-size: 0.9375rem;
      color: var(--primary-text-color);
      background: transparent;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      text-align: left;
    }
    nav.bar button {
      flex-direction: column;
      gap: 2px;
      font-size: 0.75rem;
      flex: 1;
      justify-content: center;
    }
    nav button[aria-current="page"] {
      background: color-mix(in srgb, var(--primary-color, #1f6f8b) 14%, transparent);
      color: var(--primary-color, #1f6f8b);
    }
    nav button:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: -2px;
    }
    nav .icon {
      font-size: 1.125rem;
      line-height: 1;
    }
    header {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      gap: 4px;
      min-height: 56px;
      padding: 0 8px;
      background: var(--primary-background-color);
      border-bottom: 1px solid var(--divider-color);
      box-sizing: border-box;
    }
    header h1 {
      flex: 1;
      margin: 0;
      font-size: 1.25rem;
      font-weight: 500;
      padding-left: 4px;
    }
    header button {
      min-width: 44px;
      min-height: 44px;
      font: inherit;
      font-size: 1.25rem;
      color: var(--primary-text-color);
      background: transparent;
      border: none;
      border-radius: 8px;
      cursor: pointer;
    }
    header button:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: -2px;
    }
    main {
      flex: 1;
      min-width: 0;
      padding: 16px;
      box-sizing: border-box;
    }
    :host(:not([narrow])) main {
      max-width: 1200px;
    }
    :host([narrow]) main {
      padding-bottom: 96px; /* clear the bottom bar and the Add button */
    }
    .banner {
      margin: 0 0 12px;
      padding: 10px 12px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--error-color, #b4436c) 15%, transparent);
      border: 1px solid var(--error-color, #b4436c);
      font-size: 0.875rem;
    }
    .options {
      position: relative;
    }
    .options menu {
      position: absolute;
      right: 0;
      top: 100%;
      margin: 0;
      padding: 4px;
      list-style: none;
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
      min-width: 180px;
      z-index: 30;
    }
    .options menu button {
      width: 100%;
      font-size: 0.9375rem;
      text-align: left;
    }
  `;
	}
	connectedCallback() {
		super.connectedCallback(), window.addEventListener("popstate", this.onPopState), window.addEventListener("location-changed", this.onLocationChanged), window.addEventListener("online", this.onOnline), window.addEventListener("offline", this.onOffline), this.offline = typeof navigator < "u" && !navigator.onLine, this.currentPath = this.pathFromLocation(), this.hass !== null && this.attachStore(this.hass);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), window.removeEventListener("popstate", this.onPopState), window.removeEventListener("location-changed", this.onLocationChanged), window.removeEventListener("online", this.onOnline), window.removeEventListener("offline", this.onOffline), this.store?.dispose(), this.store = null;
	}
	willUpdate(e) {
		if (e.has("hass") && this.hass !== null && this.store === null && this.attachStore(this.hass), e.has("route")) {
			let e = this.pathFromRoute();
			e !== null && e !== this.currentPath && (this.currentPath = e, this.onNavigate());
		}
	}
	attachStore(e) {
		let t = new qe(e);
		this.store = t, t.init();
	}
	pathFromRoute() {
		return this.route === null ? null : `${this.route.prefix.replace(/\/$/, "")}${this.route.path && this.route.path !== "/" ? this.route.path : ""}`;
	}
	pathFromLocation() {
		if (typeof window > "u") return M("overview");
		let { pathname: e } = window.location, t = e.match(/^\/homepot(?:\/(.*))?$/);
		return t === null ? e : `/homepot${t[1] ? `/${t[1]}` : ""}`;
	}
	syncFromLocation() {
		if (this.dialogStack.length > 0) {
			let e = this.dialogStack.pop();
			this.dialogClosers.get(e)?.(), this.dialogClosers.delete(e), this.requestUpdate();
			return;
		}
		let e = this.pathFromLocation();
		e !== this.currentPath && (this.currentPath = e, this.onNavigate());
	}
	onNavigate() {
		let e = Ve(this.currentPath);
		this.store?.refreshForScreen(e.screen), this.requestUpdate();
	}
	navigate(e) {
		e !== this.currentPath && (this.navStack.push(this.currentPath), this.currentPath = e, window.history.pushState(null, "", e), window.dispatchEvent(new CustomEvent("location-changed")), this.onNavigate());
	}
	goBack() {
		this.navStack.length > 0 ? (this.navStack.pop(), window.history.back()) : this.navigate(He(Ve(this.currentPath)));
	}
	openDialog(e, t) {
		this.dialogStack.push(e), this.dialogClosers.set(e, t), window.history.pushState({ homepotDialog: e }, "", window.location.href);
	}
	dismissDialog(e) {
		let t = this.dialogStack.lastIndexOf(e);
		t !== -1 && (this.dialogStack.splice(t, 1), this.dialogClosers.delete(e), window.history.back());
	}
	toggleMenu() {
		this.dispatchEvent(new CustomEvent("hass-toggle-menu", {
			bubbles: !0,
			composed: !0
		}));
	}
	routeInfo() {
		return Ve(this.currentPath);
	}
	screenContext() {
		return {
			store: this.store,
			navigate: (e) => this.navigate(e),
			openDialog: (e, t) => this.openDialog(e, t),
			dismissDialog: (e) => this.dismissDialog(e)
		};
	}
	renderScreen(e) {
		if (this.store === null) return x`<p role="status">Loading…</p>`;
		let t = this.screenContext();
		switch (e.screen) {
			case "bills": return x`<screen-bills .ctx=${t}></screen-bills>`;
			case "bill-edit": return x`<screen-bill-edit .ctx=${t} .billId=${e.billId}></screen-bill-edit>`;
			case "calendar": return x`<screen-calendar .ctx=${t}></screen-calendar>`;
			case "money": return x`<screen-my-money .ctx=${t}></screen-my-money>`;
			case "settings": return x`<screen-settings .ctx=${t}></screen-settings>`;
			case "goals": return x`<screen-goals .ctx=${t}></screen-goals>`;
			case "overview": return x`<screen-overview .ctx=${t}></screen-overview>`;
			case "not-found": return x`<p>
          That page does not exist.
          <a
            href=${M("overview")}
            @click=${(e) => {
				e.preventDefault(), this.navigate(M("overview"));
			}}
            >Go to the overview</a
          >.
        </p>`;
		}
	}
	render() {
		let e = this.routeInfo();
		return x`
      <div class="layout">
        <nav class="rail" aria-label="HomePot sections">
          ${Xt.map((e) => this.renderNavButton(e))}
          ${this.renderNavButton({
			screen: "settings",
			label: "Settings",
			icon: "⚙"
		})}
        </nav>
        <div class="column">
          <header>
            ${this.narrow ? x`<button aria-label="Open menu" @click=${this.toggleMenu}>☰</button>` : ""}
            ${e.screen === "bill-edit" ? x`<button aria-label="Back" @click=${() => this.goBack()}>←</button>` : ""}
            <h1>${Yt[e.screen]}</h1>
            <div class="options">
              <button
                aria-label="Options"
                aria-expanded=${this.optionsOpen ? "true" : "false"}
                @click=${() => {
			this.optionsOpen = !this.optionsOpen;
		}}
              >
                ⋮
              </button>
              ${this.optionsOpen ? x`<menu>
                      <li>
                        <button
                          @click=${() => {
			this.optionsOpen = !1, this.navigate(M("settings"));
		}}
                        >
                          Settings
                        </button>
                      </li>
                      <li>
                        <button
                          @click=${() => {
			this.optionsOpen = !1, this.store?.refresh("all");
		}}
                        >
                          Reload data
                        </button>
                      </li>
                    </menu>` : ""}
            </div>
          </header>
          <main>
            ${this.offline ? x`<p class="banner" role="status">
                    You are offline — changes will fail until the connection is back.
                  </p>` : ""}
            ${this.renderScreen(e)}
          </main>
        </div>
      </div>
      <nav class="bar" aria-label="HomePot sections">
        ${Xt.map((e) => this.renderNavButton(e))}
      </nav>
    `;
	}
	renderNavButton(e) {
		let t = this.routeInfo(), n = t.screen === e.screen || e.screen === "bills" && t.screen === "bill-edit";
		return x`
      <button
        aria-label=${e.label}
        aria-current=${n ? "page" : "false"}
        @click=${() => this.navigate(M(e.screen))}
      >
        <span class="icon" aria-hidden="true">${e.icon}</span>
        <span>${e.label}</span>
      </button>
    `;
	}
};
z([k({ attribute: !1 })], $.prototype, "hass", void 0), z([k({
	type: Boolean,
	reflect: !0
})], $.prototype, "narrow", void 0), z([k({ attribute: !1 })], $.prototype, "route", void 0), z([A()], $.prototype, "store", void 0), z([A()], $.prototype, "currentPath", void 0), z([A()], $.prototype, "optionsOpen", void 0), z([A()], $.prototype, "offline", void 0), $ = z([O("homepot-panel")], $);
export { $ as HomePotPanel };
