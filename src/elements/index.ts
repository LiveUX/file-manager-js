import type { ColorScheme, FileManagerInstance, FileManagerOptions, FilePickerInstance, FilePickerOptions, IconSetName, LocaleCode, PickerVariant, ThemeName } from '../types.js';
import { createFileManager, createFilePicker } from '../runtime/mount.js';

const BaseHTMLElement: typeof HTMLElement = typeof HTMLElement !== 'undefined'
    ? HTMLElement
    : (class {} as unknown as typeof HTMLElement);

export class LiveUXFileManagerElement extends BaseHTMLElement {
    static observedAttributes = ['base-url', 'profile', 'volume', 'path', 'theme', 'color-scheme', 'locale', 'icon-set', 'height', 'csrf-token'];

    private _instance: FileManagerInstance | null = null;
    private _options: FileManagerOptions = {};

    set options(opts: FileManagerOptions) {
        this._options = { ...opts };
        if (this.isConnected) {
            this._mount();
        }
    }

    get instance(): FileManagerInstance | null {
        return this._instance;
    }

    connectedCallback(): void {
        if (!this._instance) {
            this._mount();
        }
    }

    disconnectedCallback(): void {
        this._instance?.destroy();
        this._instance = null;
    }

    attributeChangedCallback(name: string, oldVal: string | null, newVal: string | null): void {
        if (oldVal === newVal || !this._instance) return;
        if (name === 'theme' && newVal) this._instance.setTheme(newVal as ThemeName);
        else if (name === 'color-scheme' && newVal) this._instance.setColorScheme(newVal as ColorScheme);
        else if (name === 'locale' && newVal) this._instance.setLocale(newVal as LocaleCode);
        else if (name === 'icon-set' && newVal) this._instance.setIconSet(newVal as IconSetName);
        else if (name === 'path') this._instance.navigate(newVal ?? '');
    }

    private _mount(): void {
        this._instance?.destroy();
        this._instance = createFileManager(this, {
            baseUrl: this.getAttribute('base-url') ?? undefined,
            profile: this.getAttribute('profile') ?? undefined,
            volume: this.getAttribute('volume') ?? undefined,
            path: this.getAttribute('path') ?? undefined,
            theme: (this.getAttribute('theme') as ThemeName) ?? undefined,
            colorScheme: (this.getAttribute('color-scheme') as ColorScheme) ?? undefined,
            locale: (this.getAttribute('locale') as LocaleCode) ?? undefined,
            iconSet: (this.getAttribute('icon-set') as IconSetName) ?? undefined,
            height: this.getAttribute('height') ?? '640px',
            csrfToken: this.getAttribute('csrf-token') ?? undefined,
            ...this._options,
            onSelect: (files) => {
                this._options.onSelect?.(files);
                this.dispatchEvent(new CustomEvent('select', { detail: { files }, bubbles: true }));
            },
        });
    }
}

export class LiveUXFilePickerElement extends BaseHTMLElement {
    static observedAttributes = ['theme', 'color-scheme', 'locale', 'value'];

    private _instance: FilePickerInstance | null = null;
    private _options: FilePickerOptions = {};

    set options(opts: FilePickerOptions) {
        this._options = { ...opts };
        if (this.isConnected) {
            this._mount();
        }
    }

    get instance(): FilePickerInstance | null {
        return this._instance;
    }

    connectedCallback(): void {
        if (!this._instance) {
            this._mount();
        }
    }

    disconnectedCallback(): void {
        this._instance?.destroy();
        this._instance = null;
    }

    attributeChangedCallback(name: string, oldVal: string | null, newVal: string | null): void {
        if (oldVal === newVal || !this._instance) return;
        if (name === 'theme' && newVal) this._instance.setTheme(newVal as ThemeName);
        else if (name === 'color-scheme' && newVal) this._instance.setColorScheme(newVal as ColorScheme);
        else if (name === 'locale' && newVal) this._instance.setLocale(newVal as LocaleCode);
        else if (name === 'value') this._instance.setValue(newVal ?? '');
    }

    private _mount(): void {
        this._instance?.destroy();
        this._instance = createFilePicker(this, {
            name: this.getAttribute('name') ?? undefined,
            value: this.getAttribute('value') ?? undefined,
            profile: this.getAttribute('profile') ?? undefined,
            volume: this.getAttribute('volume') ?? undefined,
            theme: (this.getAttribute('theme') as ThemeName) ?? undefined,
            colorScheme: (this.getAttribute('color-scheme') as ColorScheme) ?? undefined,
            locale: (this.getAttribute('locale') as LocaleCode) ?? undefined,
            variant: (this.getAttribute('variant') as PickerVariant) ?? undefined,
            multiple: this.hasAttribute('multiple'),
            mode: (this.getAttribute('mode') as 'modal' | 'offcanvas') ?? undefined,
            ...this._options,
            onChange: (value) => {
                this._options.onChange?.(value);
                this.dispatchEvent(new CustomEvent('change', { detail: { value }, bubbles: true }));
            },
        });
    }
}

export function registerLiveUXFileManagerElements(): void {
    if (typeof customElements === 'undefined') return;
    if (!customElements.get('liveux-file-manager')) {
        customElements.define('liveux-file-manager', LiveUXFileManagerElement);
    }
    if (!customElements.get('liveux-file-picker')) {
        customElements.define('liveux-file-picker', LiveUXFilePickerElement);
    }
}
