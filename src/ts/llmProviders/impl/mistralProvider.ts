import { OpenAiApiCompatibleProvider } from '../abstractOpenAiApiCompatibleProvider'
import { Text2SpeechVoice } from '../genericProvider'
import { base64ToBytes } from '../../helpers/audioUtils'
import { ConfigType, Text2SpeechConfig } from '../../helpers/configType'
import { logMessage } from '../../helpers/utils'

/**
 * Class with the implementation of methods useful for interfacing with the
 * Mistral AI APIs, which are compatible with the OpenAI ones, plus their
 * own moderation endpoint.
 * Official documentation: https://docs.mistral.ai
 */
export class MistralProvider extends OpenAiApiCompatibleProvider {
    private readonly text2speech: Text2SpeechConfig

    public constructor(config: ConfigType) {
        super(config, {
            serviceLabel: 'Mistral AI',
            baseUrl: 'https://api.mistral.ai',
            model: config.mistral.model,
            apiKey: config.mistral.apiKey
        })

        this.text2speech = config.mistral.text2speech
    }

    // https://docs.mistral.ai/studio/audio/text-to-speech/generate-speech
    public async getSpeechFromText(input: string): Promise<Blob> {
        logMessage(`Request for text2speech of the text: ${input}`, 'debug')

        this.checkSpeechRequest(input, this.text2speech)

        const { signal, clearAbortSignalWithTimeout } = this.createAbortSignalWithTimeout(this.servicesTimeout)

        const requestData = JSON.stringify({
            'model': this.text2speech.model,
            'input': input,
            'voice_id': this.text2speech.voice,
            'response_format': 'mp3'
        })

        const requestOptions: RequestInit = {
            method: 'POST',
            headers: this.getHeaders(),
            body: requestData,
            redirect: 'follow',
            signal: signal
        }

        const response = await fetch(`${this.baseUrl}/v1/audio/speech`, requestOptions)
        clearAbortSignalWithTimeout()

        if (!response.ok) {
            throw new Error(`${this.serviceLabel} error: ${await MistralProvider.extractErrorMessage(response)}`)
        }

        const jsonData = await response.json()
        return new Blob([base64ToBytes(jsonData.audio_data)], { type: 'audio/mpeg' })
    }

    /**
     * Returns the voices compatible with the given model, in alphabetical order.
     *
     * https://docs.mistral.ai/studio/audio/text-to-speech/voices
     */
    public async getSpeechVoices(model: string): Promise<Text2SpeechVoice[]> {
        // Without the API key, not entered yet, there is nothing to ask
        if (!this.apiKey) {
            return []
        }

        const voices: any[] = []
        let pageToken = ''

        do {
            const params = new URLSearchParams({ type: 'preset', page_size: '100', ...(pageToken && { page_token: pageToken }) })
            const response = await fetch(`${this.baseUrl}/v2/audio/voices?${params}`, { headers: this.getHeaders() })

            if (!response.ok) {
                throw new Error(`${this.serviceLabel} error: ${await MistralProvider.extractErrorMessage(response)}`)
            }

            const jsonData = await response.json()
            voices.push(...jsonData.data)
            pageToken = jsonData.next_page_token
        } while (pageToken)

        return voices
            .filter(voice => voice.compatible_tts_models?.includes(model))
            .map(voice => ({
                id: voice.id,
                name: `${voice.name} (${voice.languages[0].replace('_', '-')})`,
                isUserLanguage: voice.languages[0].split('_')[0] === this.mainUserLanguageCode
            }))
            .sort((a, b) => a.name.localeCompare(b.name))
    }

    // Classifies if text input is potentially harmful.
    // https://docs.mistral.ai/capabilities/guardrailing
    public async moderateText(input: string): Promise<{ [key: string]: number }> {
        const { signal, clearAbortSignalWithTimeout } = this.createAbortSignalWithTimeout(this.servicesTimeout)

        const requestData = JSON.stringify({
            'model': 'mistral-moderation-latest',
            'input': input
        })

        const requestOptions: RequestInit = {
            method: 'POST',
            headers: this.getHeaders(),
            body: requestData,
            redirect: 'follow',
            signal: signal
        }

        const response = await fetch(`${this.baseUrl}/v1/moderations`, requestOptions)
        clearAbortSignalWithTimeout()

        if (!response.ok) {
            throw new Error(`${this.serviceLabel} error: ${await MistralProvider.extractErrorMessage(response)}`)
        }

        const jsonData = await response.json()
        return this.normalizeModerationResponse(jsonData)
    }

    /**
     * This method normalizes the moderation response by rounding the category
     * scores to the nearest integer.
     *
     * It takes the first result from the provided JSON data and processes its
     * category scores, the result is an object where the keys are the category
     * names and the values are the rounded scores.
     */
    private normalizeModerationResponse(data: any): { [key: string]: number } {
        const categoryScores = data.results[0].category_scores
        const normalizedScores: { [key: string]: number } = {}

        // Iterate over the category scores and round the values
        for (const category in categoryScores) {
            if (categoryScores.hasOwnProperty(category)) {
                // Manage a translated string for a specific Mistral AI moderation
                // category.
                const translatedCategory = browser.i18n.getMessage(`mailModerate.mistralClassification.${category}`)

                // Round the value and store it in the normalizedScores object
                normalizedScores[translatedCategory] = Math.round(categoryScores[category] * 100)
            }
        }

        return normalizedScores
    }
}
