import type { Text2SpeechConfig } from '../helpers/configType'
import type { GenericProvider } from '../llmProviders/genericProvider'

/**
 * Custom element with the Text 2 Speech settings of a provider: audio model,
 * voice, speed and a preview of the result.
 *
 * The available models are the `<option>` declared inside the element: with a
 * single one there is nothing to choose, so its field is not displayed.
 *
 * It does not use a shadow DOM, so that its fields share the style and the
 * localization of the options page.
 */
export class Text2SpeechSettings extends HTMLElement {
    /**
     * Returns the provider configured with the current values of the page, even
     * if not saved yet. It has to be set by the page.
     */
    public getProvider: () => GenericProvider

    // Kept apart from its field, which is empty until the voices are loaded
    private voice = ''
    private lastVoicesRequest: Promise<unknown>
    private isPreviewOutdated = false

    private modelSelect: HTMLSelectElement
    private voiceSelect: HTMLSelectElement
    private speedInput: HTMLInputElement
    private audio: HTMLAudioElement

    public connectedCallback(): void {
        const models = Array.from(this.querySelectorAll('option'))

        this.innerHTML = `
            <fieldset class="light">
                <legend data-l10n-ref="options.text2speech"></legend>

                <div class="form-group model">
                    <label for="${this.id}Model" data-l10n-ref="options.text2speech.model">&nbsp;</label>
                    <select id="${this.id}Model"></select>
                </div>

                <div class="form-group">
                    <label for="${this.id}Voice" data-l10n-ref="options.text2speech.voice">&nbsp;</label>
                    <select id="${this.id}Voice"></select>
                    <div class="description error voice-error"></div>
                </div>

                <div class="form-group">
                    <label for="${this.id}Speed" data-l10n-ref="options.text2speech.speed">&nbsp;</label>
                    <input id="${this.id}Speed" type="range" min="0.25" max="4" value="1" step="0.25">
                </div>

                <div class="form-group">
                    <label for="${this.id}Preview" data-l10n-ref="options.text2speech.preview">&nbsp;</label>
                    <textarea id="${this.id}Preview" rows="2" data-l10n-ref="options.text2speech.preview.text"></textarea>
                    <button type="button" data-l10n-ref="options.text2speech.preview.listen"></button>
                    <div class="description error preview-error"></div>
                    <div class="description player" hidden><audio controls autoplay></audio></div>
                </div>
            </fieldset>
        `

        this.modelSelect = this.querySelector(`#${this.id}Model`)
        this.voiceSelect = this.querySelector(`#${this.id}Voice`)
        this.speedInput = this.querySelector(`#${this.id}Speed`)
        this.audio = this.querySelector('audio')

        this.modelSelect.append(...models)
        this.querySelector<HTMLElement>('.model').style.display = models.length > 1 ? '' : 'none'

        // Any change, whatever the field, makes the generated preview outdated
        this.addEventListener('input', () => this.resetPreview())
        this.modelSelect.addEventListener('change', () => this.loadVoices())
        this.voiceSelect.addEventListener('change', () => this.voice = this.voiceSelect.value)
        this.speedInput.addEventListener('input', () => this.updateSpeed())
        this.querySelector('button').addEventListener('click', () => this.playPreview())
    }

    public get value(): Text2SpeechConfig {
        return {
            model: this.modelSelect.value,
            voice: this.voice,
            speed: Number.parseFloat(this.speedInput.value)
        }
    }

    public set value(settings: Text2SpeechConfig | undefined) {
        if (settings?.model) {
            this.modelSelect.value = settings.model
        }

        // Nothing is selected when the saved model is no longer available
        if (this.modelSelect.selectedIndex === -1) {
            this.modelSelect.selectedIndex = 0
        }

        this.voice = settings?.voice || ''
        this.speedInput.value = (settings?.speed || 1).toString()
        this.updateSpeed()
    }

    /**
     * Loads the voices of the selected model. When the user has not chosen any
     * yet, the first one in their language is preselected, if there is one, or
     * else the first of the list.
     *
     * A saved voice is dropped only when the service no longer offers it: if the
     * list cannot be retrieved, it is preserved.
     */
    public async loadVoices(): Promise<void> {
        const error = this.querySelector('.voice-error')
        const request = this.getProvider().getSpeechVoices(this.modelSelect.value)
        this.lastVoicesRequest = request

        try {
            const voices = await request

            // A newer request has been made in the meantime
            if (this.lastVoicesRequest !== request) {
                return
            }

            error.textContent = ''
            this.voiceSelect.replaceChildren(...voices.map(voice => new Option(voice.name, voice.id)))

            if (voices.length > 0) {
                this.voiceSelect.value = this.voice || (voices.find(voice => voice.isUserLanguage) ?? voices[0]).id
                this.voice = this.voiceSelect.value
            }
        } catch (e) {
            if (this.lastVoicesRequest === request) {
                error.textContent = (e as Error).message
            }
        }
    }

    private updateSpeed(): void {
        const { speed } = this.value

        this.querySelector<HTMLElement>(`label[for=${this.id}Speed] span`).innerText = speed.toFixed(2)
        // The default one is applied whenever a new audio is loaded
        this.audio.defaultPlaybackRate = this.audio.playbackRate = speed
    }

    /**
     * Hides the player, so that it is clear that a new preview has to be
     * generated to listen to the current settings.
     */
    private resetPreview(): void {
        this.isPreviewOutdated = true
        this.audio.pause()
        this.querySelector<HTMLElement>('.player').hidden = true
        this.querySelector('.preview-error').textContent = ''
    }

    private async playPreview(): Promise<void> {
        const button = this.querySelector('button')
        const error = this.querySelector('.preview-error')

        button.disabled = true
        this.resetPreview()
        this.isPreviewOutdated = false

        try {
            const blob = await this.getProvider().getSpeechFromText(this.querySelector('textarea').value)

            // The settings have been changed while waiting
            if (this.isPreviewOutdated) {
                return
            }

            URL.revokeObjectURL(this.audio.src)
            this.audio.src = URL.createObjectURL(blob)
            this.querySelector<HTMLElement>('.player').hidden = false
        } catch (e) {
            error.textContent = (e as Error).name === 'AbortError'
                ? browser.i18n.getMessage('errorServiceTimeout')
                : (e as Error).message
        } finally {
            button.disabled = false
        }
    }
}

customElements.define('text2speech-settings', Text2SpeechSettings)
