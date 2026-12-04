/**
 * Zero-dependency Stimulus-compatible DOM Controller runtime for @liveux/file-manager.
 *
 * Implements the exact subset of Stimulus used by LiveUX FileManager controllers
 * (targets, typed values, valueChanged/targetConnected callbacks, and data-action bindings
 * with native browser event.currentTarget & modifier support) with zero external dependencies.
 */

export type ValueConstructor =
    | StringConstructor
    | NumberConstructor
    | BooleanConstructor
    | ArrayConstructor
    | ObjectConstructor;

export interface ValueDefinitionObject {
    type: ValueConstructor;
    default?: unknown;
}

export type ValueDefinition = ValueConstructor | ValueDefinitionObject;

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

interface ParsedAction {
    eventName: string;
    identifier: string;
    methodName: string;
    stop: boolean;
    prevent: boolean;
    self: boolean;
    once: boolean;
    passive: boolean;
    capture: boolean;
}

interface BoundListener {
    eventName: string;
    handler: EventListener;
    options: AddEventListenerOptions;
}

const DEFAULT_EVENT_FOR_TAG: Record<string, string> = {
    A: 'click',
    BUTTON: 'click',
    DETAILS: 'toggle',
    FORM: 'submit',
    INPUT: 'input',
    SELECT: 'change',
    TEXTAREA: 'input',
};

function camelToKebab(name: string): string {
    return name.replace(/([A-Z])/g, '-$1').toLowerCase();
}

function capitalize(name: string): string {
    return name.length > 0 ? name[0]!.toUpperCase() + name.slice(1) : '';
}

function parseValue(raw: string | null, type: ValueConstructor, defaultVal: unknown): unknown {
    if (raw === null) {
        if (defaultVal !== undefined) {
            if (Array.isArray(defaultVal)) return [...defaultVal];
            if (defaultVal && typeof defaultVal === 'object') return { ...(defaultVal as Record<string, unknown>) };
            return defaultVal;
        }
        if (type === String) return '';
        if (type === Number) return 0;
        if (type === Boolean) return false;
        if (type === Array) return [];
        if (type === Object) return {};
        return '';
    }
    if (type === String) return raw;
    if (type === Number) {
        const n = Number(raw);
        return Number.isNaN(n) ? (typeof defaultVal === 'number' ? defaultVal : 0) : n;
    }
    if (type === Boolean) {
        return !/^(?:0|false|no|off)$/i.test(raw.trim());
    }
    if (type === Array || type === Object) {
        try {
            const parsed = JSON.parse(raw);
            if (type === Array) return Array.isArray(parsed) ? parsed : [];
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch {
            return type === Array ? [] : {};
        }
    }
    return raw;
}

function serializeValue(val: unknown, type: ValueConstructor): string {
    if (type === Array || type === Object) {
        return JSON.stringify(val ?? (type === Array ? [] : {}));
    }
    if (type === Boolean) {
        return val ? 'true' : 'false';
    }
    return String(val ?? '');
}

function defaultEventNameForElement(el: Element): string {
    if (el.tagName === 'INPUT') {
        const inputType = ((el as HTMLInputElement).type || '').toLowerCase();
        if (inputType === 'submit' || inputType === 'button' || inputType === 'reset' || inputType === 'image') {
            return 'click';
        }
        if (inputType === 'checkbox' || inputType === 'radio' || inputType === 'file') {
            return 'change';
        }
    }
    return DEFAULT_EVENT_FOR_TAG[el.tagName] || 'click';
}

function parseActionAttribute(raw: string, el: Element): ParsedAction[] {
    const out: ParsedAction[] = [];
    const tokens = raw.trim().split(/\s+/).filter(Boolean);
    for (const token of tokens) {
        const arrowIdx = token.indexOf('->');
        let eventName = '';
        let rest = token;
        if (arrowIdx >= 0) {
            eventName = token.slice(0, arrowIdx);
            rest = token.slice(arrowIdx + 2);
        } else {
            eventName = defaultEventNameForElement(el);
        }
        const hashIdx = rest.indexOf('#');
        if (hashIdx <= 0) continue;
        const identifier = rest.slice(0, hashIdx);
        const methodAndMods = rest.slice(hashIdx + 1).split(':');
        const methodName = methodAndMods[0] || '';
        if (!methodName) continue;
        const mods = new Set(methodAndMods.slice(1));
        // Ignore window/document global qualifiers for element listeners (none used in FM templates, safe guard)
        const atIdx = eventName.indexOf('@');
        if (atIdx >= 0) {
            eventName = eventName.slice(0, atIdx);
        }
        out.push({
            eventName,
            identifier,
            methodName,
            stop: mods.has('stop'),
            prevent: mods.has('prevent'),
            self: mods.has('self'),
            once: mods.has('once'),
            passive: mods.has('passive'),
            capture: mods.has('capture'),
        });
    }
    return out;
}

export class DomController {
    static targets: string[] = [];
    static values: Record<string, ValueDefinition> = {};

    readonly element: HTMLElement;
    readonly identifier: string;
    _fetch: FetchLike;

    private _observer: MutationObserver | null = null;
    private _boundElements = new Map<Element, BoundListener[]>();
    private _connectedTargets = new Map<string, Set<Element>>();
    private _valueDefs = new Map<string, { type: ValueConstructor; defaultVal: unknown; attrName: string }>();
    private _mounted = false;

    constructor(element: HTMLElement, identifier: string, fetchImpl?: FetchLike) {
        this.element = element;
        this.identifier = identifier;
        this._fetch = fetchImpl || ((input: string, init?: RequestInit) => globalThis.fetch(input, init));

        const ctor = this.constructor as typeof DomController;
        this._defineTargets(ctor.targets || []);
        this._defineValues(ctor.values || {});
    }

    /**
     * Mounts the controller: binds existing data-action handlers, fires targetConnected hooks,
     * starts the DOM MutationObserver, and invokes connect().
     */
    mount(): this {
        if (this._mounted) return this;
        this._mounted = true;

        this._scanAndBindActions(this.element);
        this._syncTargetLifecycle(true);
        this._startObserver();

        if (typeof (this as unknown as { connect?: () => void }).connect === 'function') {
            (this as unknown as { connect: () => void }).connect();
        }
        return this;
    }

    /**
     * Tears down observers, listeners, and calls disconnect().
     */
    unmount(): void {
        if (!this._mounted) return;
        this._mounted = false;

        if (this._observer) {
            this._observer.disconnect();
            this._observer = null;
        }
        for (const [el, list] of this._boundElements.entries()) {
            for (const item of list) {
                el.removeEventListener(item.eventName, item.handler, item.options);
            }
        }
        this._boundElements.clear();

        if (typeof (this as unknown as { disconnect?: () => void }).disconnect === 'function') {
            (this as unknown as { disconnect: () => void }).disconnect();
        }
        this._connectedTargets.clear();
    }

    /**
     * Optional Stimulus lifecycle hooks overridden by subclasses.
     */
    connect(): void {
        // Override in subclass
    }

    disconnect(): void {
        // Override in subclass
    }

    /**
     * Scoped request helper backed by the active FileManagerTransport (or global fetch).
     */
    request(input: string, init?: RequestInit): Promise<Response> {
        return this._fetch(input, init);
    }

    private _defineTargets(targetNames: string[]): void {
        const attrName = `data-${this.identifier}-target`;
        for (const name of targetNames) {
            const cap = capitalize(name);
            this._connectedTargets.set(name, new Set());

            const queryAll = (): Element[] => {
                const matched: Element[] = [];
                if (this._matchesTargetAttr(this.element, attrName, name)) {
                    matched.push(this.element);
                }
                const nodes = this.element.querySelectorAll(`[${attrName}]`);
                for (let i = 0; i < nodes.length; i += 1) {
                    const node = nodes[i]!;
                    if (this._matchesTargetAttr(node, attrName, name)) {
                        matched.push(node);
                    }
                }
                return matched;
            };

            Object.defineProperty(this, `${name}Targets`, {
                configurable: true,
                enumerable: false,
                get: queryAll,
            });
            Object.defineProperty(this, `${name}Target`, {
                configurable: true,
                enumerable: false,
                get: () => {
                    const first = queryAll()[0];
                    if (!first) {
                        throw new Error(`Missing target element "${name}" for controller "${this.identifier}".`);
                    }
                    return first;
                },
            });
            Object.defineProperty(this, `has${cap}Target`, {
                configurable: true,
                enumerable: false,
                get: () => queryAll().length > 0,
            });
        }
    }

    private _matchesTargetAttr(el: Element, attrName: string, targetName: string): boolean {
        const raw = el.getAttribute(attrName);
        if (!raw) return false;
        if (raw === targetName) return true;
        return raw.split(/\s+/).includes(targetName);
    }

    private _defineValues(valuesMap: Record<string, ValueDefinition>): void {
        for (const [name, def] of Object.entries(valuesMap)) {
            const isObj = typeof def === 'object' && def !== null;
            const type: ValueConstructor = isObj ? (def as ValueDefinitionObject).type : (def as ValueConstructor);
            const defaultVal = isObj ? (def as ValueDefinitionObject).default : undefined;
            const attrName = `data-${this.identifier}-${camelToKebab(name)}-value`;
            const cap = capitalize(name);

            this._valueDefs.set(attrName, { type, defaultVal, attrName });

            Object.defineProperty(this, `has${cap}Value`, {
                configurable: true,
                enumerable: false,
                get: () => this.element.hasAttribute(attrName),
            });

            Object.defineProperty(this, `${name}Value`, {
                configurable: true,
                enumerable: false,
                get: () => parseValue(this.element.getAttribute(attrName), type, defaultVal),
                set: (next: unknown) => {
                    const prev = parseValue(this.element.getAttribute(attrName), type, defaultVal);
                    if (next === undefined || next === null) {
                        this.element.removeAttribute(attrName);
                    } else {
                        this.element.setAttribute(attrName, serializeValue(next, type));
                    }
                    const changedHook = (this as unknown as Record<string, unknown>)[`${name}ValueChanged`];
                    if (typeof changedHook === 'function') {
                        const parsedNext = parseValue(this.element.getAttribute(attrName), type, defaultVal);
                        if (parsedNext !== prev) {
                            (changedHook as (v: unknown, old: unknown) => void).call(this, parsedNext, prev);
                        }
                    }
                },
            });
        }
    }

    private _scanAndBindActions(root: Element): void {
        if (root.hasAttribute('data-action')) {
            this._bindElementActions(root);
        }
        const els = root.querySelectorAll('[data-action]');
        for (let i = 0; i < els.length; i += 1) {
            this._bindElementActions(els[i]!);
        }
    }

    private _unbindElement(el: Element): void {
        const existing = this._boundElements.get(el);
        if (existing) {
            for (const item of existing) {
                el.removeEventListener(item.eventName, item.handler, item.options);
            }
            this._boundElements.delete(el);
        }
    }

    private _unbindSubtree(root: Element): void {
        this._unbindElement(root);
        const els = root.querySelectorAll('[data-action]');
        for (let i = 0; i < els.length; i += 1) {
            this._unbindElement(els[i]!);
        }
    }

    private _bindElementActions(el: Element): void {
        this._unbindElement(el);
        const raw = el.getAttribute('data-action');
        if (!raw) return;

        const actions = parseActionAttribute(raw, el).filter((a) => a.identifier === this.identifier);
        if (actions.length === 0) return;

        const listeners: BoundListener[] = [];
        for (const act of actions) {
            const options: AddEventListenerOptions = {
                capture: act.capture,
                passive: act.passive,
                once: act.once,
            };
            const handler: EventListener = (event: Event) => {
                if (!this._mounted) return;
                if (act.self && event.target !== el) return;
                if (act.prevent) event.preventDefault();
                if (act.stop) event.stopPropagation();
                const fn = (this as unknown as Record<string, unknown>)[act.methodName];
                if (typeof fn === 'function') {
                    (fn as (e: Event) => unknown).call(this, event);
                }
            };
            el.addEventListener(act.eventName, handler, options);
            listeners.push({ eventName: act.eventName, handler, options });
        }
        this._boundElements.set(el, listeners);
    }

    private _syncTargetLifecycle(silentConnect = false): void {
        const attrName = `data-${this.identifier}-target`;
        for (const [name, prevSet] of this._connectedTargets.entries()) {
            const nextSet = new Set<Element>();
            if (this._matchesTargetAttr(this.element, attrName, name)) {
                nextSet.add(this.element);
            }
            const nodes = this.element.querySelectorAll(`[${attrName}]`);
            for (let i = 0; i < nodes.length; i += 1) {
                const node = nodes[i]!;
                if (this._matchesTargetAttr(node, attrName, name)) {
                    nextSet.add(node);
                }
            }

            const disconnHook = (this as unknown as Record<string, unknown>)[`${name}TargetDisconnected`];
            for (const oldEl of prevSet) {
                if (!nextSet.has(oldEl)) {
                    prevSet.delete(oldEl);
                    if (typeof disconnHook === 'function') {
                        (disconnHook as (el: Element) => void).call(this, oldEl);
                    }
                }
            }

            const connHook = (this as unknown as Record<string, unknown>)[`${name}TargetConnected`];
            for (const newEl of nextSet) {
                if (!prevSet.has(newEl)) {
                    prevSet.add(newEl);
                    if (!silentConnect && typeof connHook === 'function') {
                        (connHook as (el: Element) => void).call(this, newEl);
                    }
                }
            }
        }
    }

    private _startObserver(): void {
        if (typeof MutationObserver !== 'function') return;
        const targetAttr = `data-${this.identifier}-target`;
        const observedAttrs = ['data-action', targetAttr, ...this._valueDefs.keys()];

        this._observer = new MutationObserver((mutations) => {
            if (!this._mounted) return;
            let targetsDirty = false;
            for (const m of mutations) {
                if (m.type === 'childList') {
                    for (let i = 0; i < m.removedNodes.length; i += 1) {
                        const node = m.removedNodes[i];
                        if (node && node.nodeType === 1) {
                            this._unbindSubtree(node as Element);
                            targetsDirty = true;
                        }
                    }
                    for (let i = 0; i < m.addedNodes.length; i += 1) {
                        const node = m.addedNodes[i];
                        if (node && node.nodeType === 1) {
                            this._scanAndBindActions(node as Element);
                            targetsDirty = true;
                        }
                    }
                } else if (m.type === 'attributes' && m.target && m.target.nodeType === 1) {
                    const el = m.target as Element;
                    const attr = m.attributeName || '';
                    if (attr === 'data-action') {
                        this._bindElementActions(el);
                    } else if (attr === targetAttr) {
                        targetsDirty = true;
                    } else if (el === this.element && this._valueDefs.has(attr)) {
                        const def = this._valueDefs.get(attr)!;
                        const propName = attr
                            .slice(`data-${this.identifier}-`.length, -'-value'.length)
                            .replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
                        const hook = (this as unknown as Record<string, unknown>)[`${propName}ValueChanged`];
                        if (typeof hook === 'function') {
                            const nextVal = parseValue(this.element.getAttribute(attr), def.type, def.defaultVal);
                            const prevVal = parseValue(m.oldValue, def.type, def.defaultVal);
                            if (nextVal !== prevVal) {
                                (hook as (v: unknown, o: unknown) => void).call(this, nextVal, prevVal);
                            }
                        }
                    }
                }
            }
            if (targetsDirty) {
                this._syncTargetLifecycle(false);
            }
        });

        this._observer.observe(this.element, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeOldValue: true,
            attributeFilter: observedAttrs,
        });
    }
}
