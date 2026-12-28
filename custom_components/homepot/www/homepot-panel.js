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
})(e) : e, { is: l, defineProperty: u, getOwnPropertyDescriptor: d, getOwnPropertyNames: ee, getOwnPropertySymbols: te, getPrototypeOf: ne } = Object, f = globalThis, re = f.trustedTypes, ie = re ? re.emptyScript : "", ae = f.reactiveElementPolyfillSupport, p = (e, t) => e, m = {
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
}, h = (e, t) => !l(e, t), oe = {
	attribute: !0,
	type: String,
	converter: m,
	reflect: !1,
	useDefault: !1,
	hasChanged: h
};
Symbol.metadata ??= Symbol("metadata"), f.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var g = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = oe) {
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
		return this.elementProperties.get(e) ?? oe;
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
			let i = (n.converter?.toAttribute === void 0 ? m : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? m : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? h)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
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
g.elementStyles = [], g.shadowRootOptions = { mode: "open" }, g[p("elementProperties")] = /* @__PURE__ */ new Map(), g[p("finalized")] = /* @__PURE__ */ new Map(), ae?.({ ReactiveElement: g }), (f.reactiveElementVersions ??= []).push("2.1.2");
// node_modules/lit-html/lit-html.js
var _ = globalThis, se = (e) => e, v = _.trustedTypes, ce = v ? v.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, le = "$lit$", y = `lit$${Math.random().toFixed(9).slice(2)}$`, ue = "?" + y, de = `<${ue}>`, b = document, x = () => b.createComment(""), S = (e) => e === null || typeof e != "object" && typeof e != "function", fe = Array.isArray, pe = (e) => fe(e) || typeof e?.[Symbol.iterator] == "function", me = "[ 	\n\f\r]", C = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, he = /-->/g, ge = />/g, w = RegExp(`>|${me}(?:([^\\s"'>=/]+)(${me}*=${me}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), _e = /'/g, ve = /"/g, ye = /^(?:script|style|textarea|title)$/i, T = ((e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}))(1), E = Symbol.for("lit-noChange"), D = Symbol.for("lit-nothing"), be = /* @__PURE__ */ new WeakMap(), O = b.createTreeWalker(b, 129);
function xe(e, t) {
	if (!fe(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return ce === void 0 ? t : ce.createHTML(t);
}
var Se = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = C;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === C ? c[1] === "!--" ? o = he : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = w) : (ye.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = w) : o = ge : o === w ? c[0] === ">" ? (o = i ?? C, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? w : c[3] === "\"" ? ve : _e) : o === ve || o === _e ? o = w : o === he || o === ge ? o = C : (o = w, i = void 0);
		let d = o === w && e[t + 1].startsWith("/>") ? " " : "";
		a += o === C ? n + de : l >= 0 ? (r.push(s), n.slice(0, l) + le + n.slice(l) + y + d) : n + y + (l === -2 ? t : d);
	}
	return [xe(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, k = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = Se(t, n);
		if (this.el = e.createElement(l, r), O.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = O.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(le)) {
					let t = u[o++], n = i.getAttribute(e).split(y), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? we : r[1] === "?" ? Te : r[1] === "@" ? Ee : M
					}), i.removeAttribute(e);
				} else e.startsWith(y) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (ye.test(i.tagName)) {
					let e = i.textContent.split(y), t = e.length - 1;
					if (t > 0) {
						i.textContent = v ? v.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], x()), O.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], x());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === ue) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(y, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += y.length - 1;
				}
			}
			a++;
		}
	}
	static createElement(e, t) {
		let n = b.createElement("template");
		return n.innerHTML = e, n;
	}
};
function A(e, t, n = e, r) {
	if (t === E) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = S(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = A(e, i._$AS(e, t.values), i, r)), t;
}
var Ce = class {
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
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? b).importNode(t, !0);
		O.currentNode = r;
		let i = O.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new j(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new De(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = O.nextNode(), a++);
		}
		return O.currentNode = b, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, j = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = D, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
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
		e = A(this, e, t), S(e) ? e === D || e == null || e === "" ? (this._$AH !== D && this._$AR(), this._$AH = D) : e !== this._$AH && e !== E && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? pe(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== D && S(this._$AH) ? this._$AA.nextSibling.data = e : this.T(b.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = k.createElement(xe(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new Ce(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = be.get(e.strings);
		return t === void 0 && be.set(e.strings, t = new k(e)), t;
	}
	k(t) {
		fe(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(x()), this.O(x()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = se(e).nextSibling;
			se(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, M = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = D, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = D;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = A(this, e, t, 0), a = !S(e) || e !== this._$AH && e !== E, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = A(this, r[n + o], t, o), s === E && (s = this._$AH[o]), a ||= !S(s) || s !== this._$AH[o], s === D ? e = D : e !== D && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === D ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, we = class extends M {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === D ? void 0 : e;
	}
}, Te = class extends M {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== D);
	}
}, Ee = class extends M {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = A(this, e, t, 0) ?? D) === E) return;
		let n = this._$AH, r = e === D && n !== D || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== D && (n === D || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, De = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		A(this, e);
	}
};
(0, _.litHtmlPolyfillSupport)?.(k, j), (_.litHtmlVersions ??= []).push("3.3.3");
var Oe = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new j(t.insertBefore(x(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, N = globalThis, P = class extends g {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = Oe(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return E;
	}
};
P._$litElement$ = !0, P.finalized = !0, N.litElementHydrateSupport?.({ LitElement: P }), (0, N.litElementPolyfillSupport)?.({ LitElement: P }), (N.litElementVersions ??= []).push("4.2.2");
// node_modules/@lit/reactive-element/decorators/custom-element.js
var F = (e) => (t, n) => {
	n === void 0 ? customElements.define(e, t) : n.addInitializer(() => {
		customElements.define(e, t);
	});
}, ke = {
	attribute: !0,
	type: String,
	converter: m,
	reflect: !1,
	hasChanged: h
}, Ae = (e = ke, t, n) => {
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
function I(e) {
	return (t, n) => typeof n == "object" ? Ae(e, t, n) : ((e, t, n) => {
		let r = t.hasOwnProperty(n);
		return t.constructor.createProperty(n, e), r ? Object.getOwnPropertyDescriptor(t, n) : void 0;
	})(e, t, n);
}
// node_modules/@lit/reactive-element/decorators/state.js
function L(e) {
	return I({
		...e,
		state: !0,
		attribute: !1
	});
}
// src/router.ts
var R = "/homepot";
function z(e) {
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
function B(e, t) {
	switch (e) {
		case "overview": return `${R}/`;
		case "bills": return `${R}/bills`;
		case "bill-edit": return t ? `${R}/bills/${t}` : `${R}/bills/new`;
		case "money": return `${R}/money`;
		case "settings": return `${R}/settings`;
		case "goals": return `${R}/goals`;
		case "not-found": return `${R}/`;
	}
}
function je(e) {
	return e.screen === "bill-edit" ? B("bills") : B("overview");
}
// src/api.ts
var V = class extends Error {
	constructor(e, t) {
		super(t), this.name = "HomePotApiError", this.code = e;
	}
}, Me = [
	"not_loaded",
	"not_member",
	"forbidden",
	"not_found",
	"invalid",
	"conflict",
	"unauthorized"
];
function Ne(e) {
	if (e instanceof V) return e;
	let t = e;
	return new V(typeof t?.code == "string" && Me.includes(t.code) ? t.code : "unknown", typeof t?.message == "string" && t.message !== "" ? t.message : "Something went wrong.");
}
var Pe = class {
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
			throw Ne(e);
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
	setSharePaid(e, t, n) {
		return this.call("homepot/entries/set_share_paid", {
			entry_id: e,
			member_id: t,
			...n === void 0 ? {} : { paid_on: n }
		});
	}
	entryUpdate(e, t) {
		return this.call("homepot/entries/update", {
			entry_id: e,
			...t
		});
	}
	skipEntry(e) {
		return this.call("homepot/entries/skip", { entry_id: e });
	}
};
// src/store.ts
function Fe() {
	let e = /* @__PURE__ */ new Date();
	return {
		year: e.getFullYear(),
		month: e.getMonth() + 1
	};
}
var Ie = class {
	constructor(e) {
		this.state = {
			session: null,
			roster: [],
			bills: [],
			incomes: [],
			entries: [],
			month: Fe(),
			loading: !0,
			error: null
		}, this.listeners = [], this.unsubscribe = null, this.loadSeq = 0, this.api = new Pe(e);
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
			let n = await this.api.sessionGet();
			if (t !== this.loadSeq) return;
			let r = { session: n }, i = e === "all" || e === "members" || e === "bills", a = e === "all" || e === "bills", o = e === "all" || e === "bills" || e === "entries" || e === "incomes";
			if (i || a) {
				let e = await this.api.roster();
				if (t !== this.loadSeq) return;
				if (r.roster = e.members, a) {
					let e = await this.api.billsList();
					if (t !== this.loadSeq) return;
					r.bills = e.bills;
				}
			}
			if (e === "all" || e === "incomes") {
				let e = await this.api.incomesList();
				if (t !== this.loadSeq) return;
				r.incomes = e.incomes;
			}
			if (o) {
				let e = await this.api.monthGet(this.state.month.year, this.state.month.month);
				if (t !== this.loadSeq) return;
				r.entries = e.entries;
			}
			this.patch({
				...r,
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
			case "bills":
			case "bill-edit": return this.refresh("bills");
			case "money": return this.refresh("incomes");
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
};
// src/dates.ts
function H() {
	let e = /* @__PURE__ */ new Date(), t = String(e.getMonth() + 1).padStart(2, "0"), n = String(e.getDate()).padStart(2, "0");
	return `${e.getFullYear()}-${t}-${n}`;
}
function Le(e) {
	let t = /* @__PURE__ */ new Date();
	t.setDate(t.getDate() + e);
	let n = String(t.getMonth() + 1).padStart(2, "0"), r = String(t.getDate()).padStart(2, "0");
	return `${t.getFullYear()}-${n}-${r}`;
}
// src/types.ts
var Re = [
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
function ze(e) {
	if (e === null) return 0;
	let t = Re.find((t) => t.name === e);
	return t ? t.perYear : 0;
}
function Be(e) {
	let t = e.trim().replace(/^[£$€]\s*/, "").replace(/ /g, ",");
	if (!/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t) && !/^\d+(\.\d{1,2})?$/.test(t)) return null;
	let [n, r = ""] = t.replace(/,/g, "").split("."), i = Number(n) * 100 + Number(r.padEnd(2, "0"));
	return Number.isSafeInteger(i) ? i : null;
}
function Ve(e) {
	let t = e < 0 ? "-" : "", n = Math.abs(Math.trunc(e));
	return `${t}${Math.floor(n / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${(n % 100).toString().padStart(2, "0")}`;
}
function U(e) {
	return `£${Ve(e)}`;
}
function He(e, t) {
	if (t <= 0) throw RangeError("denominator must be positive");
	let n = Math.floor(e / t);
	return (e - n * t) * 2 >= t ? n + 1 : n;
}
function Ue(e, t) {
	return e * ze(t);
}
function We(e, t) {
	return t === null ? null : He(Ue(e, t), 12);
}
function Ge(e, t) {
	if (e === null || t === null) return "";
	let n = We(e, t), r = Ue(e, t);
	return n === null ? "" : `≈ ${U(n)}/month · ${U(r)}/year`;
}
// \0@oxc-project+runtime@0.161.0/helpers/esm/decorate.js
function W(e, t, n, r) {
	var i = arguments.length, a = i < 3 ? t : r === null ? r = Object.getOwnPropertyDescriptor(t, n) : r, o;
	if (typeof Reflect == "object" && typeof Reflect.decorate == "function") a = Reflect.decorate(e, t, n, r);
	else for (var s = e.length - 1; s >= 0; s--) (o = e[s]) && (a = (i < 3 ? o(a) : i > 3 ? o(t, n, a) : o(t, n)) || a);
	return i > 3 && a && Object.defineProperty(t, n, a), a;
}
// src/screens/bills.ts
var Ke = [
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
], G = class extends P {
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
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 36px;
      padding: 0 10px;
      border-radius: 999px;
      border: 1px solid var(--divider-color);
      background: transparent;
      color: var(--primary-text-color);
      font: inherit;
      font-size: 0.8125rem;
      cursor: pointer;
    }
    .chip[aria-pressed="true"] {
      cursor: default;
      border-color: var(--success-color, #2a9d8f);
      color: var(--success-color, #2a9d8f);
    }
    .chip .dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      flex: none;
    }
    .chip:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 1px;
    }
    .actions {
      display: flex;
      gap: 8px;
      margin-top: 8px;
    }
    .actions button {
      min-height: 44px;
      padding: 0 12px;
      font: inherit;
      font-size: 0.875rem;
      color: var(--primary-text-color);
      background: transparent;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      cursor: pointer;
    }
    .badge {
      display: inline-block;
      font-size: 0.75rem;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid currentColor;
    }
    .badge.overdue {
      color: var(--error-color, #b4436c);
    }
    .badge.soon {
      color: var(--warning-color, #e9a23b);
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
	async markPaid(e, t) {
		if (this.ctx !== null && e.paid[t] === void 0) try {
			await this.ctx.store.api.setSharePaid(e.id, t), await this.ctx.store.refresh("entries");
		} catch (e) {
			this.ctx.store.setError(e instanceof Error ? e.message : "Failed to mark paid.");
		}
	}
	async skip(e) {
		if (this.ctx !== null) try {
			await this.ctx.store.api.skipEntry(e.id), await this.ctx.store.refresh("entries");
		} catch (e) {
			this.ctx.store.setError(e instanceof Error ? e.message : "Failed to skip.");
		}
	}
	entryStatus(e) {
		if (e.skipped) return T`<span class="badge">Skipped</span>`;
		if (Object.keys(e.shares).every((t) => e.paid[t] !== void 0)) return T`<span class="badge" style="color:var(--success-color,#2a9d8f)">Paid</span>`;
		let t = H();
		return e.due_date < t ? T`<span class="badge overdue">Overdue</span>` : e.due_date <= Le(3) ? T`<span class="badge soon">Due soon</span>` : null;
	}
	renderEntry(e) {
		let t = this.ctx;
		if (t === null) return T`<li></li>`;
		let n = t.store;
		return T`
      <li class="card">
        <div class="row">
          <span class="name">
            <a
              href=${`/homepot/bills/${e.bill_id}`}
              @click=${(n) => {
			n.preventDefault(), t.navigate(`/homepot/bills/${e.bill_id}`);
		}}
              >${e.name}</a
            >
          </span>
          <span class="amount">${U(e.amount)}</span>
          ${this.entryStatus(e)}
        </div>
        <div class="meta">Due ${e.due_date}${e.overridden ? " · edited" : ""}</div>
        <div class="chips">
          ${Object.entries(e.shares).map(([t, r]) => {
			let i = e.paid[t], a = i !== void 0;
			return T`
              <button
                class="chip"
                aria-pressed=${a ? "true" : "false"}
                aria-label=${`${n.memberName(t)} ${a ? `paid ${i}` : `owes ${U(r)}`}`}
                @click=${() => void this.markPaid(e, t)}
              >
                <span
                  class="dot"
                  style="background:${n.memberColour(t)}"
                  aria-hidden="true"
                ></span>
                ${n.memberName(t)} ${U(r)} ${a ? `✓ ${i}` : ""}
              </button>
            `;
		})}
        </div>
        ${e.skipped ? "" : T`<div class="actions">
                <button @click=${() => void this.skip(e)}>Skip this one</button>
              </div>`}
      </li>
    `;
	}
	renderBill(e) {
		let t = this.ctx;
		if (t === null) return T`<li></li>`;
		let n = e.one_off ? "one-off" : (e.frequency ?? "").replace(/_/g, " ");
		return T`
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
          <span class="amount">${U(e.amount)}</span>
          ${e.needs_review ? T`<span class="badge review">Needs review</span>` : null}
        </div>
        <div class="meta">
          ${e.category || "uncategorised"} · ${n}
          ${e.end_date ? ` · ends ${e.end_date}` : ""}
        </div>
      </li>
    `;
	}
	render() {
		let e = this.ctx;
		if (e === null) return T`<p>Loading…</p>`;
		let { store: t } = e, { state: n } = t, r = n.session;
		if (r !== null && r.member === null) return T`
        <div class="empty">
          <p>You are not a HomePot member yet.</p>
          <p>Ask an admin to turn you on in Settings → Members.</p>
        </div>
      `;
		if (r !== null && r.member !== null && !r.member.active) return T`<div class="empty"><p>HomePot is turned off for you.</p></div>`;
		let i = [...new Set(n.bills.map((e) => e.category).filter((e) => e !== ""))].sort(), a = n.entries.filter((e) => this.matchesFilters(e.name, e.category, Object.keys(e.shares))), o = n.bills.filter((e) => this.matchesFilters(e.name, e.category, e.split.participants)), { year: s, month: c } = n.month;
		return T`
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
          aria-label="Filter by category"
          .value=${this.categoryFilter}
          @change=${(e) => {
			this.categoryFilter = e.target.value;
		}}
        >
          <option value="">All categories</option>
          ${i.map((e) => T`<option value=${e}>${e}</option>`)}
        </select>
        <select
          aria-label="Filter by member"
          .value=${this.memberFilter}
          @change=${(e) => {
			this.memberFilter = e.target.value;
		}}
        >
          <option value="">Everyone</option>
          ${n.roster.filter((e) => e.active).map((e) => T`<option value=${e.id}>${e.display_name}</option>`)}
        </select>
        <button class="add-wide" @click=${() => e.navigate("/homepot/bills/new")}>
          + Add bill
        </button>
        <div class="month" aria-label="Month">
          <button aria-label="Previous month" @click=${() => this.shiftMonth(-1)}>‹</button>
          <span>${Ke[c - 1]} ${s}</span>
          <button aria-label="Next month" @click=${() => this.shiftMonth(1)}>›</button>
        </div>
      </div>

      ${n.error === null ? "" : T`<p class="banner" role="alert">
              ${n.error}
              <button @click=${() => void t.refresh("all")}>Retry</button>
            </p>`}
      ${n.loading ? T`<p role="status">Loading…</p>` : T`<h2>${Ke[c - 1]} ${s} — due</h2>
              ${a.length === 0 ? T`<div class="empty">
                      <p>
                        Nothing due this
                        month${this.search !== "" || this.categoryFilter !== "" || this.memberFilter !== "" ? " matching your filters" : ""}.
                      </p>
                      ${this.search === "" && this.categoryFilter === "" && this.memberFilter === "" ? T`<p>
                              <button
                                class="add-wide"
                                @click=${() => e.navigate("/homepot/bills/new")}
                              >
                                Add your first bill
                              </button>
                            </p>` : ""}
                    </div>` : T`<ul>
                      ${a.map((e) => this.renderEntry(e))}
                    </ul>`}

              <h2>Bills</h2>
              ${o.length === 0 ? T`<div class="empty"><p>No bills yet.</p></div>` : T`<ul>
                      ${o.map((e) => this.renderBill(e))}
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
W([I({ attribute: !1 })], G.prototype, "ctx", void 0), W([I({
	type: Boolean,
	reflect: !0
})], G.prototype, "wide", void 0), W([L()], G.prototype, "search", void 0), W([L()], G.prototype, "categoryFilter", void 0), W([L()], G.prototype, "memberFilter", void 0), G = W([F("screen-bills")], G);
// src/components/dialog.ts
var K = class extends P {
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
		return this.open ? T`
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
        ${this.confirmLabel === "" ? "" : T`<div class="actions">
                <button @click=${this.requestClose}>Cancel</button>
                <button class="primary" @click=${this.requestConfirm}>${this.confirmLabel}</button>
              </div>`}
      </div>
    ` : T``;
	}
};
W([I()], K.prototype, "title", void 0), W([I({ attribute: "confirm-label" })], K.prototype, "confirmLabel", void 0), W([I({
	type: Boolean,
	reflect: !0
})], K.prototype, "open", void 0), K = W([F("hp-dialog")], K);
// src/components/money-input.ts
var q = class extends P {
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
		e.has("value") && !this.touched && (this.text = this.value === null ? "" : Ve(this.value));
	}
	onInput(e) {
		this.touched = !0;
		let t = e.target;
		this.text = t.value;
		let n = Be(this.text);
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
		let e = `money-${this.label.toLowerCase().replace(/\W+/g, "-")}`, t = Ge(this.value, this.frequency);
		return T`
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
W([I()], q.prototype, "label", void 0), W([I({ attribute: !1 })], q.prototype, "value", void 0), W([I({ attribute: !1 })], q.prototype, "frequency", void 0), W([I({
	type: Boolean,
	attribute: "required"
})], q.prototype, "required", void 0), W([L()], q.prototype, "text", void 0), W([L()], q.prototype, "touched", void 0), q = W([F("hp-money-input")], q);
// src/splits.ts
var qe = 1e4, Je = class extends Error {};
function Ye(e, t) {
	let n = t.reduce((e, t) => e + t, 0);
	if (n <= 0) throw new Je("weights must be positive");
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
function Xe(e, t, n, r, i = {}) {
	if (n.length === 0) throw new Je("a split needs at least one participant");
	let a;
	if (e === "equal") a = n.map(() => 1);
	else if (e === "percent") a = r;
	else if (e === "amount") return Object.fromEntries(n.map((e, t) => [e, r[t] ?? 0]));
	else {
		let e = n.map((e) => i[e] ?? 0);
		if (e.some((e) => e < 0)) throw new Je("income cannot be negative");
		a = e.reduce((e, t) => e + t, 0) === 0 ? n.map(() => 1) : e;
	}
	let o = Ye(t, a);
	return Object.fromEntries(n.map((e, t) => [e, o[t] ?? 0]));
}
function Ze(e, t, n, r) {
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
var Qe = [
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
], J = class extends P {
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
		return this.value.method === "income" ? this.value.participants.length === 0 ? "Choose at least one person." : null : Ze(this.value.method, this.value.participants, this.value.values, this.amount);
	}
	shares() {
		if (this.problem() !== null && this.value.method !== "percent" && this.value.method !== "amount") return null;
		try {
			return this.value.method === "income" ? this.incomeShares : Xe(this.value.method, this.amount, this.value.participants, this.value.values, {});
		} catch {
			return null;
		}
	}
	onMethod(e) {
		let t = e.target.value, n = t === "percent" ? this.value.participants.map(() => this.value.participants.length > 0 ? Math.floor(qe / this.value.participants.length) : 0) : t === "amount" ? this.value.participants.map(() => 0) : [];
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
		return T`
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
		return T`
      <fieldset>
        <legend>Split</legend>
        <select aria-label="Split method" @change=${this.onMethod}>
          ${Qe.map((e) => T`
              <option value=${e.value} ?selected=${this.value.method === e.value}>
                ${e.label}
              </option>
            `)}
        </select>

        ${this.members.length === 0 ? T`<p class="note">No active members yet.</p>` : this.members.map((t) => {
			let n = this.value.participants.indexOf(t.id), r = n !== -1;
			return T`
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
                    ${r && e ? T`<span class="share">${U(e[t.id] ?? 0)}</span>` : ""}
                  </div>
                `;
		})}
        ${n === null ? "" : T`<p class="totals ${t === null ? "good" : "bad"}" role="status">
                ${this.value.method === "percent" ? "Total" : "Sum"}:
                ${n.toFixed(2)}${this.value.method === "percent" ? "%" : ""}
                ${this.value.method === "amount" ? ` of ${U(this.amount)}` : ""}
                ${t === null ? " ✓" : ""}
              </p>`}
        ${t === null ? "" : T`<p class="totals bad" role="alert">${t}</p>`}
        ${this.value.method === "income" ? T`<p class="note">
                Shares follow each person's income; everyone included must have income sharing on.
                Others in a proportional split can work out your income from your share.
              </p>` : ""}
        ${this.incomePreviewError === null ? "" : T`<p class="totals bad" role="alert">${this.incomePreviewError}</p>`}
      </fieldset>
    `;
	}
};
W([I({ attribute: !1 })], J.prototype, "members", void 0), W([I({ type: Number })], J.prototype, "amount", void 0), W([I({ attribute: !1 })], J.prototype, "value", void 0), W([I({ attribute: !1 })], J.prototype, "previewIncome", void 0), W([L()], J.prototype, "incomeShares", void 0), W([L()], J.prototype, "incomePreviewError", void 0), J = W([F("hp-split-editor")], J);
// src/screens/bill-edit.ts
function $e() {
	return {
		name: "",
		category: "",
		amountText: "",
		amount: null,
		oneOff: !1,
		frequency: "monthly",
		anchorDate: H(),
		endDate: "",
		notes: "",
		split: {
			method: "equal",
			participants: [],
			values: []
		}
	};
}
function et(e) {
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
var Y = class extends P {
	constructor(...e) {
		super(...e), this.ctx = null, this.billId = null, this.form = $e(), this.loaded = !1, this.saving = !1, this.error = null, this.splitValid = !1, this.splitProblem = null, this.confirmingDelete = !1, this.confirmingEnd = !1, this.revision = 0, this.unsubscribe = null;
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
	onStoreChange() {
		this.loaded || this.loadForm();
	}
	loadForm() {
		let e = this.ctx?.store;
		if (e === void 0) return;
		if (this.billId === null) {
			this.form = $e(), this.revision = 0, this.loaded = !0;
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
		t === void 0 ? e.state.loading || (this.error = "This bill no longer exists.", this.loaded = !0) : (this.form = et(t), this.revision = t.revision, this.loaded = !0);
	}
	onSplitChange(e) {
		this.form = {
			...this.form,
			split: e.detail.split
		}, this.splitValid = e.detail.valid, this.splitProblem = e.detail.problem;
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
				window.history.replaceState(null, "", B("bill-edit", e.bill.id)), window.dispatchEvent(new CustomEvent("location-changed")), this.billId = e.bill.id, this.revision = e.bill.revision;
			} else {
				let e = await t.api.billUpdate(this.billId, this.revision, n);
				this.revision = e.bill.revision, this.form = et(e.bill);
			}
			await t.refresh("bills");
		} catch (e) {
			this.handleError(e);
		} finally {
			this.saving = !1;
		}
	}
	handleError(e) {
		e instanceof V && e.code === "conflict" ? (this.error = "This bill changed in another session. Reload to see the latest, then re-apply your edit.", this.ctx?.store.refresh("bills")) : this.error = e instanceof Error ? e.message : "Saving failed.";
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
				await e.store.api.billDelete(this.billId), e.navigate(B("bills"));
			} catch (e) {
				this.error = e instanceof V ? e.message : "Deleting failed. A bill with a paid share cannot be deleted.";
			}
		}
	}
	render() {
		let e = this.ctx;
		if (e === null) return T`<p>Loading…</p>`;
		if (!this.loaded) return T`<p role="status">Loading…</p>`;
		let t = e.store, n = t.state.roster.filter((e) => e.active), r = this.form.name.trim() !== "" && this.splitValid && !this.saving;
		return T`
      <form
        @submit=${(e) => {
			e.preventDefault(), this.save();
		}}
      >
        ${this.error === null ? "" : T`<p class="banner error" role="alert">${this.error}</p>`}

        <div class="field">
          <label for="bill-name">Name</label>
          <input
            id="bill-name"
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

        <div class="inline">
          <div class="field">
            <label for="bill-category">Category</label>
            <input
              id="bill-category"
              type="text"
              list="homepot-categories"
              .value=${this.form.category}
              @input=${(e) => {
			this.form = {
				...this.form,
				category: e.target.value
			};
		}}
            />
            <datalist id="homepot-categories">
              ${[...new Set(t.state.bills.map((e) => e.category).filter((e) => e !== ""))].map((e) => T`<option value=${e}></option>`)}
            </datalist>
          </div>
          <div class="field">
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
          </div>
        </div>

        <div class="inline">
          <div class="toggle">
            <input
              id="bill-oneoff"
              type="checkbox"
              .checked=${this.form.oneOff}
              @change=${(e) => {
			this.form = {
				...this.form,
				oneOff: e.target.checked
			};
		}}
            />
            <label for="bill-oneoff">One-off (no repeats)</label>
          </div>
          ${this.form.oneOff ? "" : T`<div class="field">
                  <label for="bill-frequency">Repeats</label>
                  <select
                    id="bill-frequency"
                    .value=${this.form.frequency ?? "monthly"}
                    @change=${(e) => {
			this.form = {
				...this.form,
				frequency: e.target.value
			};
		}}
                  >
                    ${Re.map((e) => T`<option value=${e.name}>${e.label}</option>`)}
                  </select>
                </div>`}
          <div class="field">
            <label for="bill-anchor">First due</label>
            <input
              id="bill-anchor"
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
			this.form = {
				...this.form,
				notes: e.target.value
			};
		}}
          ></textarea>
        </div>

        <div class="actions">
          <button type="submit" class="primary" ?disabled=${!r}>
            ${this.saving ? "Saving…" : "Save"}
          </button>
          <button type="button" @click=${() => e.navigate(B("bills"))}>Cancel</button>
        </div>

        ${this.billId === null ? "" : T`<div class="field">
                  <label for="bill-end">End this bill on (optional)</label>
                  <div class="inline">
                    <input
                      id="bill-end"
                      type="date"
                      .value=${this.form.endDate}
                      @change=${(e) => {
			this.form = {
				...this.form,
				endDate: e.target.value
			};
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
W([I({ attribute: !1 })], Y.prototype, "ctx", void 0), W([I({ attribute: !1 })], Y.prototype, "billId", void 0), W([L()], Y.prototype, "form", void 0), W([L()], Y.prototype, "loaded", void 0), W([L()], Y.prototype, "saving", void 0), W([L()], Y.prototype, "error", void 0), W([L()], Y.prototype, "splitValid", void 0), W([L()], Y.prototype, "splitProblem", void 0), W([L()], Y.prototype, "confirmingDelete", void 0), W([L()], Y.prototype, "confirmingEnd", void 0), Y = W([F("screen-bill-edit")], Y);
// src/screens/my-money.ts
function tt() {
	return {
		id: null,
		revision: 0,
		name: "",
		amountText: "",
		amount: null,
		oneOff: !1,
		frequency: "monthly",
		anchorDate: H(),
		endDate: ""
	};
}
var X = class extends P {
	constructor(...e) {
		super(...e), this.ctx = null, this.form = tt(), this.editorOpen = !1, this.confirmingDelete = null, this.confirmingEnd = !1, this.pendingEnd = null, this.error = null, this.saving = !1, this.unsubscribe = null;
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
	openEditor(e) {
		this.form = e === null ? tt() : {
			id: e.id,
			revision: e.revision,
			name: e.name,
			amountText: String(e.amount / 100),
			amount: e.amount,
			oneOff: e.one_off,
			frequency: e.frequency,
			anchorDate: e.anchor_date,
			endDate: ""
		}, this.error = null, this.editorOpen = !0, this.ctx?.openDialog("income-editor", () => {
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
					}), await e.store.refresh("incomes"), this.closeEditor();
				} catch (e) {
					this.error = e instanceof V && e.code === "conflict" ? "This income changed in another session. Reload and try again." : e instanceof Error ? e.message : "Saving failed.";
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
				await t.store.api.incomeEnd(e.id, H()), await t.store.refresh("incomes");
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
		if (e === null) return T``;
		let t = e.store, n = t.state.session?.member;
		if (n == null) return T``;
		let r = t.state.entries.filter((e) => !e.skipped), i = r.reduce((e, t) => e + (t.shares[n.id] ?? 0), 0), a = r.reduce((e, t) => e + (t.paid[n.id] === void 0 ? 0 : t.shares[n.id] ?? 0), 0), o = t.state.incomes.filter((e) => e.member_id === n.id && !e.one_off && e.end_date === null).reduce((e, t) => e + (We(t.amount, t.frequency) ?? 0), 0), s = o - i;
		return T`
      <h2>This month</h2>
      <table>
        <tbody>
          <tr>
            <th scope="row">Your shares due</th>
            <td class="num">${U(i)}</td>
          </tr>
          <tr>
            <th scope="row">Paid so far</th>
            <td class="num">${U(a)}</td>
          </tr>
          <tr>
            <th scope="row">Still to pay</th>
            <td class="num">${U(i - a)}</td>
          </tr>
          <tr>
            <th scope="row">Monthly income (recurring)</th>
            <td class="num">${U(o)}</td>
          </tr>
          <tr>
            <th scope="row">Left over per month</th>
            <td class="num leftover">${U(s)}</td>
          </tr>
        </tbody>
      </table>
    `;
	}
	render() {
		let e = this.ctx;
		if (e === null) return T`<p>Loading…</p>`;
		let t = e.store, { state: n } = t, r = n.session?.member;
		if (n.session !== null && r === null) return T`
        <div class="empty">
          <p>You are not a HomePot member yet.</p>
          <p>Ask an admin to turn you on in Settings → Members.</p>
        </div>
      `;
		if (r != null && !r.active) return T`<div class="empty"><p>HomePot is turned off for you.</p></div>`;
		let i = n.incomes.filter((e) => e.end_date === null), a = n.incomes.filter((e) => e.end_date !== null);
		return T`
      ${n.error === null ? "" : T`<p class="banner" role="alert">
              ${n.error} <button @click=${() => t.setError(null)}>Dismiss</button>
            </p>`}
      ${this.summary()}

      <h2>Your income</h2>
      ${i.length === 0 ? T`<div class="empty">
              <p>No income recorded yet.</p>
              <p>
                Adding income unlocks income-proportional bill splits (with your consent) and powers
                the left-over figure.
              </p>
              <p>
                <button class="primary" @click=${() => this.openEditor(null)}>Add income</button>
              </p>
            </div>` : T`<ul>
              ${i.map((e) => this.renderIncome(e))}
            </ul>`}
      <p>
        <button class="primary" @click=${() => this.openEditor(null)}>+ Add income</button>
      </p>

      ${a.length === 0 ? "" : T`<h2>Ended</h2>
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
				oneOff: e.target.checked
			};
		}}
          />
          <label for="income-oneoff">One-off (a bonus, for example)</label>
        </div>
        ${this.form.oneOff ? "" : T`<div class="field">
                <label for="income-frequency">Repeats</label>
                <select
                  id="income-frequency"
                  .value=${this.form.frequency ?? "monthly"}
                  @change=${(e) => {
			this.form = {
				...this.form,
				frequency: e.target.value
			};
		}}
                >
                  ${Re.map((e) => T`<option value=${e.name}>${e.label}</option>`)}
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
        ${this.form.id === null ? "" : T`<p>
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
		return T`
      <li class="card">
        <div class="row">
          <span class="name">${e.name}</span>
          <span class="amount">${U(e.amount)}</span>
        </div>
        <div class="meta">
          ${t} · from ${e.anchor_date}
          ${e.end_date === null ? "" : ` · ended ${e.end_date}`}
        </div>
        ${e.end_date === null && n !== null ? T`<div class="actions">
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
W([I({ attribute: !1 })], X.prototype, "ctx", void 0), W([L()], X.prototype, "form", void 0), W([L()], X.prototype, "editorOpen", void 0), W([L()], X.prototype, "confirmingDelete", void 0), W([L()], X.prototype, "confirmingEnd", void 0), W([L()], X.prototype, "error", void 0), W([L()], X.prototype, "saving", void 0), X = W([F("screen-my-money")], X);
// src/screens/placeholder.ts
var Z = class extends P {
	constructor(...e) {
		super(...e), this.screen = "overview";
	}
	static {
		this.styles = o`
    :host {
      display: block;
      max-width: 560px;
      margin: 48px auto;
      padding: 24px;
      border-radius: 12px;
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      text-align: center;
    }
    h2 {
      margin: 0 0 8px;
      font-size: 1.25rem;
      font-weight: 500;
    }
    p {
      margin: 0;
      opacity: 0.8;
    }
  `;
	}
	render() {
		return T`
      <h2>${this.screen === "goals" ? "Goals" : "Overview"}</h2>
      <p>This screen arrives in ${this.screen === "goals" ? "phase 6" : "phase 7"}. Bills and My money are ready now.</p>
    `;
	}
};
W([I()], Z.prototype, "screen", void 0), Z = W([F("screen-placeholder")], Z);
// src/screens/settings.ts
var nt = [
	"#e63946",
	"#f4a261",
	"#2a9d8f",
	"#457b9d",
	"#9b5de5",
	"#00bbf9",
	"#f15bb5",
	"#00f5d4"
], Q = class extends P {
	constructor(...e) {
		super(...e), this.ctx = null, this.displayName = "", this.colour = nt[0], this.shareIncome = !1, this.remindDays = 3, this.remindTime = "09:00", this.initialised = !1, this.saving = !1, this.saved = !1, this.error = null, this.candidates = [], this.fullMembers = [], this.pendingToggle = null, this.confirmingErase = null, this.unsubscribe = null;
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
    .field input[type="time"] {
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
    .field input:focus-visible {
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
	onStore() {
		let e = this.ctx?.store;
		if (e === void 0) return;
		let t = e.state.session?.member;
		t != null && !this.initialised && (this.displayName = t.display_name, this.colour = t.colour, this.shareIncome = t.share_income_for_splits, this.remindDays = t.remind_days_before, this.remindTime = t.remind_time, this.initialised = !0);
		let n = e.state.session;
		n !== null && n.is_admin && (e.api.candidates().then((e) => {
			this.candidates = e.candidates;
		}).catch(() => {
			this.candidates = [];
		}), e.api.membersList().then((e) => {
			this.fullMembers = (e.members ?? []).filter((e) => e !== null);
		}).catch(() => {
			this.fullMembers = [];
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
	affectedBillNames(e) {
		let t = this.ctx?.store;
		if (t === void 0) return [];
		let n = t.state.entries, r = /* @__PURE__ */ new Set();
		for (let n of t.state.bills) n.split.participants.includes(e) && r.add(n.name);
		for (let t of n) t.shares[e] !== void 0 && r.add(t.name);
		return [...r].sort();
	}
	askToggle(e, t) {
		this.pendingToggle = {
			...e,
			turningOff: t,
			affectedBills: t ? this.affectedBillNames(e.memberId) : []
		}, this.ctx?.openDialog("member-toggle", () => {
			this.pendingToggle = null;
		});
	}
	async confirmToggle() {
		let e = this.ctx, t = this.pendingToggle;
		if (this.pendingToggle = null, e?.dismissDialog("member-toggle"), e !== null && t !== null) try {
			await e.store.api.setActive(t.haUserId, !t.turningOff), await this.afterMemberChange();
		} catch (e) {
			this.error = e instanceof V ? e.message : "Updating the member failed.";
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
				this.error = e instanceof V ? e.message : "Erasing failed.";
			}
		}
	}
	render() {
		let e = this.ctx;
		if (e === null) return T`<p>Loading…</p>`;
		let t = e.store.state.session, n = t?.member ?? null;
		return T`
      ${this.error === null ? "" : T`<p class="banner error" role="alert">${this.error}</p>`}
      ${this.saved ? T`<p class="banner success" role="status">Saved.</p>` : ""}
      ${n === null ? T`<section>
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
        ${this.pendingToggle?.turningOff === !0 ? T`<p>
                  Their data is kept and they disappear from pickers. Equal and income splits
                  recalculate among the others; percent and amount splits are flagged "Needs review"
                  until fixed.
                </p>
                ${this.pendingToggle.affectedBills.length === 0 ? T`<p>No bills involve them right now.</p>` : T`<p>Bills affected:</p>
                        <ul class="affected">
                          ${this.pendingToggle.affectedBills.map((e) => T`<li>${e}</li>`)}
                        </ul>`}` : T`<p>They become an active member immediately and keep any data they had.</p>`}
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
    `;
	}
	renderProfile(e) {
		return T`
      <section>
        <h2>Your profile</h2>
        ${e.active ? "" : T`<p class="banner error" role="status">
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
            ${nt.map((e) => T`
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
        <button class="primary" ?disabled=${this.saving} @click=${() => void this.saveProfile()}>
          ${this.saving ? "Saving…" : "Save profile"}
        </button>
      </section>
    `;
	}
	renderAdmin() {
		return T`
      <section>
        <h2>Members</h2>
        ${this.fullMembers.length === 0 ? T`<div class="empty"><p>No members yet — enable someone below.</p></div>` : T`<ul class="members">
                ${this.fullMembers.map((e) => T`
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
        ${this.candidates.length === 0 ? T`<p>Everyone on this Home Assistant instance is already a member.</p>` : T`<ul class="members">
                ${this.candidates.map((e) => T`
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
    `;
	}
};
W([I({ attribute: !1 })], Q.prototype, "ctx", void 0), W([L()], Q.prototype, "displayName", void 0), W([L()], Q.prototype, "colour", void 0), W([L()], Q.prototype, "shareIncome", void 0), W([L()], Q.prototype, "remindDays", void 0), W([L()], Q.prototype, "remindTime", void 0), W([L()], Q.prototype, "initialised", void 0), W([L()], Q.prototype, "saving", void 0), W([L()], Q.prototype, "saved", void 0), W([L()], Q.prototype, "error", void 0), W([L()], Q.prototype, "candidates", void 0), W([L()], Q.prototype, "fullMembers", void 0), W([L()], Q.prototype, "pendingToggle", void 0), W([L()], Q.prototype, "confirmingErase", void 0), Q = W([F("screen-settings")], Q);
// src/homepot-panel.ts
var rt = {
	overview: "HomePot",
	bills: "Bills",
	"bill-edit": "Bill",
	money: "My money",
	settings: "Settings",
	goals: "Goals",
	"not-found": "HomePot"
}, it = [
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
		screen: "goals",
		label: "Goals",
		icon: "◎"
	},
	{
		screen: "money",
		label: "My money",
		icon: "£"
	}
], $ = class extends P {
	constructor(...e) {
		super(...e), this.hass = null, this.narrow = !1, this.route = null, this.store = null, this.currentPath = B("overview"), this.optionsOpen = !1, this.offline = !1, this.navStack = [], this.dialogStack = [], this.dialogClosers = /* @__PURE__ */ new Map(), this.onPopState = () => this.syncFromLocation(), this.onLocationChanged = () => this.syncFromLocation(), this.onOnline = () => {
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
		let t = new Ie(e);
		this.store = t, t.init();
	}
	pathFromRoute() {
		return this.route === null ? null : `${this.route.prefix.replace(/\/$/, "")}${this.route.path && this.route.path !== "/" ? this.route.path : ""}`;
	}
	pathFromLocation() {
		if (typeof window > "u") return B("overview");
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
		let e = z(this.currentPath);
		this.store?.refreshForScreen(e.screen), this.requestUpdate();
	}
	navigate(e) {
		e !== this.currentPath && (this.navStack.push(this.currentPath), this.currentPath = e, window.history.pushState(null, "", e), window.dispatchEvent(new CustomEvent("location-changed")), this.onNavigate());
	}
	goBack() {
		this.navStack.length > 0 ? (this.navStack.pop(), window.history.back()) : this.navigate(je(z(this.currentPath)));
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
		return z(this.currentPath);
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
		if (this.store === null) return T`<p role="status">Loading…</p>`;
		let t = this.screenContext();
		switch (e.screen) {
			case "bills": return T`<screen-bills .ctx=${t}></screen-bills>`;
			case "bill-edit": return T`<screen-bill-edit .ctx=${t} .billId=${e.billId}></screen-bill-edit>`;
			case "money": return T`<screen-my-money .ctx=${t}></screen-my-money>`;
			case "settings": return T`<screen-settings .ctx=${t}></screen-settings>`;
			case "overview":
			case "goals": return T`<screen-placeholder .screen=${e.screen}></screen-placeholder>`;
			case "not-found": return T`<p>
          That page does not exist.
          <a
            href=${B("overview")}
            @click=${(e) => {
				e.preventDefault(), this.navigate(B("overview"));
			}}
            >Go to the overview</a
          >.
        </p>`;
		}
	}
	render() {
		let e = this.routeInfo();
		return T`
      <div class="layout">
        <nav class="rail" aria-label="HomePot sections">
          ${it.map((e) => this.renderNavButton(e))}
          ${this.renderNavButton({
			screen: "settings",
			label: "Settings",
			icon: "⚙"
		})}
        </nav>
        <div class="column">
          <header>
            ${this.narrow ? T`<button aria-label="Open menu" @click=${this.toggleMenu}>☰</button>` : ""}
            ${e.screen === "bill-edit" ? T`<button aria-label="Back" @click=${() => this.goBack()}>←</button>` : ""}
            <h1>${rt[e.screen]}</h1>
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
              ${this.optionsOpen ? T`<menu>
                      <li>
                        <button
                          @click=${() => {
			this.optionsOpen = !1, this.navigate(B("settings"));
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
            ${this.offline ? T`<p class="banner" role="status">
                    You are offline — changes will fail until the connection is back.
                  </p>` : ""}
            ${this.renderScreen(e)}
          </main>
        </div>
      </div>
      <nav class="bar" aria-label="HomePot sections">
        ${it.map((e) => this.renderNavButton(e))}
      </nav>
    `;
	}
	renderNavButton(e) {
		let t = this.routeInfo(), n = t.screen === e.screen || e.screen === "bills" && t.screen === "bill-edit";
		return T`
      <button
        aria-label=${e.label}
        aria-current=${n ? "page" : "false"}
        @click=${() => this.navigate(B(e.screen))}
      >
        <span class="icon" aria-hidden="true">${e.icon}</span>
        <span>${e.label}</span>
      </button>
    `;
	}
};
W([I({ attribute: !1 })], $.prototype, "hass", void 0), W([I({
	type: Boolean,
	reflect: !0
})], $.prototype, "narrow", void 0), W([I({ attribute: !1 })], $.prototype, "route", void 0), W([L()], $.prototype, "store", void 0), W([L()], $.prototype, "currentPath", void 0), W([L()], $.prototype, "optionsOpen", void 0), W([L()], $.prototype, "offline", void 0), $ = W([F("homepot-panel")], $);
export { $ as HomePotPanel };
