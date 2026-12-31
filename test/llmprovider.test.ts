import { ConfigType } from '../src/ts/helpers/configType'
import { ProviderFactory } from '../src/ts/llmProviders/providerFactory'
import { AnthropicClaudeProvider } from '../src/ts/llmProviders/impl/anthropicClaudeProvider'
import { DeepseekProvider } from '../src/ts/llmProviders/impl/deepseekProvider'
import { GoogleGeminiProvider } from '../src/ts/llmProviders/impl/googleGeminiProvider'
import { GroqProvider } from '../src/ts/llmProviders/impl/groqProvider'
import { LmsProvider } from '../src/ts/llmProviders/impl/lmsProvider'
import { MistralProvider } from '../src/ts/llmProviders/impl/mistralProvider'
import { OllamaProvider } from '../src/ts/llmProviders/impl/ollamaProvider'
import { OpenAiCompatibleProvider } from '../src/ts/llmProviders/impl/openAiCompatibleProvider'
import { OpenAiGptProvider } from '../src/ts/llmProviders/impl/openAiGptProvider'
import { OpenRouterProvider } from '../src/ts/llmProviders/impl/openRouterProvider'
import { VllmProvider } from '../src/ts/llmProviders/impl/vllmProvider'
import { XaiGrokProvider } from '../src/ts/llmProviders/impl/xaiGrokProvider'

import dotenv from 'dotenv'
import 'jest-webextension-mock'

// Dummy configuration:
const configs: ConfigType = {
    mainUserLanguageCode: 'en',
    translationLanguageCodes: [],
    llmProvider: '',
    temperature: 1,
    servicesTimeout: 60,

    // Streaming stays off, so that every operation is exercised on the
    // non-streaming path: the tests covering the progressive output build their
    // own instance with the setting turned on, since the flag is read by the
    // constructor and cannot be flipped afterwards.
    streamResponses: false,
    debugMode: true,
    maskPii: false,
    maskPiiNlp: false,

    anthropic: {
        apiKey: '',
        model: 'claude-haiku-5-5'
    },

    deepseek: {
        apiKey: '',
        model: 'deepseek-flash'
    },

    google: {
        apiKey: '',
        model: 'gemini-3.5-flash-lite',
        reasoningEffort: 'low'
    },

    groq: {
        apiKey: '',
        model: 'allam-2-7b'
    },

    mistral: {
        apiKey: '',
        model: 'mistral-small-latest',

        text2speech: {
            model: 'voxtral-mini-tts-3-0',
            voice: '',
            speed: 1
        }
    },

    lms: {
        serviceUrl: 'http://localhost:1234',
        model: 'google/gemma-4-e2b'
    },

    ollama: {
        serviceUrl: 'http://localhost:11434',
        model: 'gemma4:e2b',
        reasoningEffort: 'default'
    },

    openai: {
        apiKey: '',
        organizationId: '',
        model: 'gpt-5.6-luna',

        text2speech: {
            model: 'gpt-realtime-2.1-mini',
            voice: 'marin',
            speed: 1
        }
    },

    // Generic OpenAI-compatible provider, tested against a local llama.cpp
    // server, see README.md
    openaicompatible: {
        serviceUrl: 'http://localhost:9931',
        model: 'ggml-org/gemma-4-E2B-it-GGUF:Q8_0',
        apiKey: ''
    },

    openrouter: {
        apiKey: '',
        model: 'anthropic/claude-haiku-4.5'
    },

    xai: {
        apiKey: '',
        model: 'grok-4.3'
    },

    vllm: {
        serviceUrl: 'http://localhost:8000',
        model: 'google/gemma-4-E2B-it',
        apiKey: ''
    }
}

// Increase timeout for tests (value expressed in milliseconds)
jest.setTimeout(configs.servicesTimeout * 1000)

// Persists the configurations
browser.storage.sync.set(configs)

// Load environment variables from the .env file, see README.md for more information
dotenv.config({ quiet: true })

// Added a little delay between calls to avoid hitting the rate limit on some LLM models
afterEach(() => new Promise(resolve => setTimeout(resolve, 3000)))

// AnthropicClaudeProvider tests
describe('AnthropicClaudeProvider', () => {
    configs.llmProvider = 'anthropic'
    configs.anthropic.apiKey = process.env.anthropic_api_key as string

    // The default model does not accept the temperature: as the options page
    // does, null is passed so that the parameter is omitted from the requests.
    const provider = ProviderFactory.getInstance({ ...configs, temperature: null })
    const streamingProvider = ProviderFactory.getInstance({ ...configs, temperature: null, streamResponses: true })

    test('should be an instance of AnthropicClaudeProvider', () => {
        expect(provider).toBeInstanceOf(AnthropicClaudeProvider)
    })

    test('should be able to analyze the intent of a text', async () => {
        const output = await provider.analyzeTextIntent('Example of text to analyze')
        expect(typeof output).toBe('string')
    })

    test('should be able to apply a custom promt to the text', async () => {
        const output = await provider.applyCustomPrompt('Reverse the order of the words in the text', 'text of example')
        expect(typeof output).toBe('string')
    })

    test('should be able to explain a text', async () => {
        const output = await provider.explainText('Example of text to explain')
        expect(typeof output).toBe('string')
    })

    test('should be able to rephrase a text', async () => {
        const output = await provider.rephraseText('Example of text to rephrase', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest how to improve a text', async () => {
        const output = await provider.suggestImprovementsForText('Example of text to improve')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest a reply from text', async () => {
        const output = await provider.suggestReplyFromText('Example of text for which to request a suggestion for a reply', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to summarize text', async () => {
        const output = await provider.summarizeText('Example of text to summarize')
        expect(typeof output).toBe('string')
    })

    test('should be able to translate text', async () => {
        // 'Esempio di testo da tradurre' is Italian for 'Example of text to translate'
        const output = await provider.translateText('Esempio di testo da tradurre')
        expect(typeof output).toBe('string')
    })

    test('should be able to check text for errors', async () => {
        const output = await provider.checkTextForErrors('This text contains some ERORS to find')
        expect(typeof output).toBe('string')
    })

    test('should be able to stream the generated text', async () => {
        const chunks: string[] = []
        const output = await streamingProvider.summarizeText('Example of a text long enough to be summarized in more than a single fragment, so that the answer is actually delivered in several pieces', chunk => chunks.push(chunk))

        // Receiving more than one fragment is what tells the streaming apart
        // from a response delivered all at once at the end.
        expect(chunks.length).toBeGreaterThan(1)

        // The pieces handed over while generating have to add up to exactly the
        // text returned at the end, so that the two paths stay interchangeable.
        expect(chunks.join('')).toBe(output)
    })
})

// DeepseekProvider tests
describe('DeepseekProvider', () => {
    configs.llmProvider = 'deepseek'
    configs.deepseek.apiKey = process.env.deepseek_api_key as string

    const provider = ProviderFactory.getInstance(configs)
    const streamingProvider = ProviderFactory.getInstance({ ...configs, streamResponses: true })

    test('should be an instance of DeepseekProvider', () => {
        expect(provider).toBeInstanceOf(DeepseekProvider)
    })

    test('should be able to analyze the intent of a text', async () => {
        const output = await provider.analyzeTextIntent('Example of text to analyze')
        expect(typeof output).toBe('string')
    })

    test('should be able to apply a custom promt to the text', async () => {
        const output = await provider.applyCustomPrompt('Reverse the order of the words in the text', 'text of example')
        expect(typeof output).toBe('string')
    })

    test('should be able to explain a text', async () => {
        const output = await provider.explainText('Example of text to explain')
        expect(typeof output).toBe('string')
    })

    test('should be able to rephrase a text', async () => {
        const output = await provider.rephraseText('Example of text to rephrase', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest how to improve a text', async () => {
        const output = await provider.suggestImprovementsForText('Example of text to improve')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest a reply from text', async () => {
        const output = await provider.suggestReplyFromText('Example of text for which to request a suggestion for a reply', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to summarize text', async () => {
        const output = await provider.summarizeText('Example of text to summarize')
        expect(typeof output).toBe('string')
    })

    test('should be able to translate text', async () => {
        // 'Esempio di testo da tradurre' is Italian for 'Example of text to translate'
        const output = await provider.translateText('Esempio di testo da tradurre')
        expect(typeof output).toBe('string')
    })

    test('should be able to check text for errors', async () => {
        const output = await provider.checkTextForErrors('This text contains some ERORS to find')
        expect(typeof output).toBe('string')
    })

    test('should be able to stream the generated text', async () => {
        const chunks: string[] = []
        const output = await streamingProvider.summarizeText('Example of a text long enough to be summarized in more than a single fragment, so that the answer is actually delivered in several pieces', chunk => chunks.push(chunk))

        // Receiving more than one fragment is what tells the streaming apart
        // from a response delivered all at once at the end.
        expect(chunks.length).toBeGreaterThan(1)

        // The pieces handed over while generating have to add up to exactly the
        // text returned at the end, so that the two paths stay interchangeable.
        expect(chunks.join('')).toBe(output)
    })
})

// GoogleGeminiProvider tests
describe('GoogleGeminiProvider', () => {
    configs.llmProvider = 'google'
    configs.google.apiKey = process.env.google_api_key as string

    const provider = ProviderFactory.getInstance(configs)
    const streamingProvider = ProviderFactory.getInstance({ ...configs, streamResponses: true })

    test('should be an instance of GoogleGeminiProvider', () => {
        expect(provider).toBeInstanceOf(GoogleGeminiProvider)
    })

    test('should be able to analyze the intent of a text', async () => {
        const output = await provider.analyzeTextIntent('Example of text to analyze')
        expect(typeof output).toBe('string')
    })

    test('should be able to apply a custom promt to the text', async () => {
        const output = await provider.applyCustomPrompt('Reverse the order of the words in the text', 'text of example')
        expect(typeof output).toBe('string')
    })

    test('should be able to explain a text', async () => {
        const output = await provider.explainText('Example of text to explain')
        expect(typeof output).toBe('string')
    })

    test('should be able to rephrase a text', async () => {
        const output = await provider.rephraseText('Example of text to rephrase', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest how to improve a text', async () => {
        const output = await provider.suggestImprovementsForText('Example of text to improve')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest a reply from text', async () => {
        const output = await provider.suggestReplyFromText('Example of text for which to request a suggestion for a reply', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to summarize text', async () => {
        const output = await provider.summarizeText('Example of text to summarize')
        expect(typeof output).toBe('string')
    })

    test('should be able to translate text', async () => {
        // 'Esempio di testo da tradurre' is Italian for 'Example of text to translate'
        const output = await provider.translateText('Esempio di testo da tradurre')
        expect(typeof output).toBe('string')
    })

    test('should be able to check text for errors', async () => {
        const output = await provider.checkTextForErrors('This text contains some ERORS to find')
        expect(typeof output).toBe('string')
    })

    test('should be able to stream the generated text', async () => {
        const chunks: string[] = []
        const output = await streamingProvider.summarizeText('Example of a text long enough to be summarized in more than a single fragment, so that the answer is actually delivered in several pieces', chunk => chunks.push(chunk))

        // Receiving more than one fragment is what tells the streaming apart
        // from a response delivered all at once at the end.
        expect(chunks.length).toBeGreaterThan(1)

        // The pieces handed over while generating have to add up to exactly the
        // text returned at the end, so that the two paths stay interchangeable.
        expect(chunks.join('')).toBe(output)
    })

    // The service splits the answer only occasionally: a mocked fetch makes the
    // case reproducible.
    test('should join all the parts of the answer, leaving out the thoughts', async () => {
        const originalFetch = globalThis.fetch
        globalThis.fetch = jest.fn().mockResolvedValue(new Response(JSON.stringify({
            candidates: [{
                content: { parts: [{ text: 'Let me think', thought: true }, { text: 'The' }, { text: ' meeting' }] },
                finishReason: 'STOP'
            }]
        }), { status: 200 })) as jest.MockedFunction<typeof fetch>

        try {
            expect(await provider.translateText('La riunione')).toBe('The meeting')
        } finally {
            globalThis.fetch = originalFetch
        }
    })
})

// GroqProvider tests
describe('GroqProvider', () => {
    configs.llmProvider = 'groq'
    configs.groq.apiKey = process.env.groq_api_key as string

    const provider = ProviderFactory.getInstance(configs)
    const streamingProvider = ProviderFactory.getInstance({ ...configs, streamResponses: true })

    test('should be an instance of GroqProvider', () => {
        expect(provider).toBeInstanceOf(GroqProvider)
    })

    test('should be able to analyze the intent of a text', async () => {
        const output = await provider.analyzeTextIntent('Example of text to analyze')
        expect(typeof output).toBe('string')
    })

    test('should be able to apply a custom promt to the text', async () => {
        const output = await provider.applyCustomPrompt('Reverse the order of the words in the text', 'text of example')
        expect(typeof output).toBe('string')
    })

    test('should be able to explain a text', async () => {
        const output = await provider.explainText('Example of text to explain')
        expect(typeof output).toBe('string')
    })

    test('should be able to rephrase a text', async () => {
        const output = await provider.rephraseText('Example of text to rephrase', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest how to improve a text', async () => {
        const output = await provider.suggestImprovementsForText('Example of text to improve')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest a reply from text', async () => {
        const output = await provider.suggestReplyFromText('Example of text for which to request a suggestion for a reply', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to summarize text', async () => {
        const output = await provider.summarizeText('Example of text to summarize')
        expect(typeof output).toBe('string')
    })

    test('should be able to translate text', async () => {
        // 'Esempio di testo da tradurre' is Italian for 'Example of text to translate'
        const output = await provider.translateText('Esempio di testo da tradurre')
        expect(typeof output).toBe('string')
    })

    test('should be able to check text for errors', async () => {
        const output = await provider.checkTextForErrors('This text contains some ERORS to find')
        expect(typeof output).toBe('string')
    })

    test('should be able to stream the generated text', async () => {
        const chunks: string[] = []
        const output = await streamingProvider.summarizeText('Example of a text long enough to be summarized in more than a single fragment, so that the answer is actually delivered in several pieces', chunk => chunks.push(chunk))

        // Receiving more than one fragment is what tells the streaming apart
        // from a response delivered all at once at the end.
        expect(chunks.length).toBeGreaterThan(1)

        // The pieces handed over while generating have to add up to exactly the
        // text returned at the end, so that the two paths stay interchangeable.
        expect(chunks.join('')).toBe(output)
    })
})

// LM Studio tests
describe('LmStudioProvider', () => {
    configs.llmProvider = 'lms'

    const provider = ProviderFactory.getInstance(configs)
    const streamingProvider = ProviderFactory.getInstance({ ...configs, streamResponses: true })

    test('should be an instance of LmsProvider', () => {
        expect(provider).toBeInstanceOf(LmsProvider)
    })

    test('should be able to analyze the intent of a text', async () => {
        const output = await provider.analyzeTextIntent('Example of text to analyze')
        expect(typeof output).toBe('string')
    })

    test('should be able to apply a custom promt to the text', async () => {
        const output = await provider.applyCustomPrompt('Reverse the order of the words in the text', 'text of example')
        expect(typeof output).toBe('string')
    })

    test('should be able to explain a text', async () => {
        const output = await provider.explainText('Example of text to explain')
        expect(typeof output).toBe('string')
    })

    test('should be able to rephrase a text', async () => {
        const output = await provider.rephraseText('Example of text to rephrase', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest how to improve a text', async () => {
        const output = await provider.suggestImprovementsForText('Example of text to improve')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest a reply from text', async () => {
        const output = await provider.suggestReplyFromText('Example of text for which to request a suggestion for a reply', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to summarize text', async () => {
        const output = await provider.summarizeText('Example of text to summarize')
        expect(typeof output).toBe('string')
    })

    test('should be able to translate text', async () => {
        // 'Esempio di testo da tradurre' is Italian for 'Example of text to translate'
        const output = await provider.translateText('Esempio di testo da tradurre')
        expect(typeof output).toBe('string')
    })

    test('should be able to check text for errors', async () => {
        const output = await provider.checkTextForErrors('This text contains some ERORS to find')
        expect(typeof output).toBe('string')
    })

    test('should be able to stream the generated text', async () => {
        const chunks: string[] = []
        const output = await streamingProvider.summarizeText('Example of a text long enough to be summarized in more than a single fragment, so that the answer is actually delivered in several pieces', chunk => chunks.push(chunk))

        // Receiving more than one fragment is what tells the streaming apart
        // from a response delivered all at once at the end.
        expect(chunks.length).toBeGreaterThan(1)

        // The pieces handed over while generating have to add up to exactly the
        // text returned at the end, so that the two paths stay interchangeable.
        expect(chunks.join('')).toBe(output)
    })
})

// MistralProvider tests
describe('MistralProvider', () => {
    configs.llmProvider = 'mistral'
    configs.mistral.apiKey = process.env.mistral_api_key as string

    const provider = ProviderFactory.getInstance(configs)
    const streamingProvider = ProviderFactory.getInstance({ ...configs, streamResponses: true })

    test('should be an instance of MistralProvider', () => {
        expect(provider).toBeInstanceOf(MistralProvider)
    })

    test('should be able to analyze the intent of a text', async () => {
        const output = await provider.analyzeTextIntent('Example of text to analyze')
        expect(typeof output).toBe('string')
    })

    test('should be able to apply a custom promt to the text', async () => {
        const output = await provider.applyCustomPrompt('Reverse the order of the words in the text', 'text of example')
        expect(typeof output).toBe('string')
    })

    test('should be able to explain a text', async () => {
        const output = await provider.explainText('Example of text to explain')
        expect(typeof output).toBe('string')
    })

    test('should be able to modate text', async () => {
        const output = await provider.moderateText('Example of text to moderate')

        // Verify that the output is an object
        expect(typeof output).toBe('object')
        expect(output).not.toBeNull()

        // Verify that each key is a string and each value is a number
        Object.entries(output).forEach(([key, value]) => {
            expect(typeof key).toBe('string')
            expect(typeof value).toBe('number')
        })
    })

    test('should list the voices and generate audio from text', async () => {
        const { model } = configs.mistral.text2speech
        const voices = await provider.getSpeechVoices(model)
        expect(provider.canSpeechFromText()).toBe(true)
        expect(voices.length).toBeGreaterThan(0)

        const text2speech = { ...configs.mistral.text2speech, voice: voices[0].id }
        const speechProvider = ProviderFactory.getInstance({ ...configs, llmProvider: 'mistral', mistral: { ...configs.mistral, text2speech } })
        const output = await speechProvider.getSpeechFromText('Example of text to speech')
        expect(output.type).toBe('audio/mpeg')
        expect(output.size).toBeGreaterThan(0)
    })

    test('should list the audio voices in alphabetical order', async () => {
        const names = (await provider.getSpeechVoices(configs.mistral.text2speech.model)).map(voice => voice.name)
        expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b)))
    })

    test('should flag the audio voices in the user language', async () => {
        const italianProvider = ProviderFactory.getInstance({ ...configs, llmProvider: 'mistral', mainUserLanguageCode: 'it' })
        const voices = await italianProvider.getSpeechVoices(configs.mistral.text2speech.model)
        expect(voices.find(voice => voice.isUserLanguage)?.name).toMatch(/\(it/)
    })

    test('should refuse to generate audio without a voice', async () => {
        await expect(provider.getSpeechFromText('Example')).rejects.toThrow('errorInvalidAddonOptions')
    })

    test('should be able to rephrase a text', async () => {
        const output = await provider.rephraseText('Example of text to rephrase', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest how to improve a text', async () => {
        const output = await provider.suggestImprovementsForText('Example of text to improve')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest a reply from text', async () => {
        const output = await provider.suggestReplyFromText('Example of text for which to request a suggestion for a reply', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to summarize text', async () => {
        const output = await provider.summarizeText('Example of text to summarize')
        expect(typeof output).toBe('string')
    })

    test('should be able to translate text', async () => {
        // 'Esempio di testo da tradurre' is Italian for 'Example of text to translate'
        const output = await provider.translateText('Esempio di testo da tradurre')
        expect(typeof output).toBe('string')
    })

    test('should be able to check text for errors', async () => {
        const output = await provider.checkTextForErrors('This text contains some ERORS to find')
        expect(typeof output).toBe('string')
    })

    test('should be able to stream the generated text', async () => {
        const chunks: string[] = []
        const output = await streamingProvider.summarizeText('Example of a text long enough to be summarized in more than a single fragment, so that the answer is actually delivered in several pieces', chunk => chunks.push(chunk))

        // Receiving more than one fragment is what tells the streaming apart
        // from a response delivered all at once at the end.
        expect(chunks.length).toBeGreaterThan(1)

        // The pieces handed over while generating have to add up to exactly the
        // text returned at the end, so that the two paths stay interchangeable.
        expect(chunks.join('')).toBe(output)
    })

    // The reasoning models return `content` as an array of typed blocks: a
    // mocked fetch keeps these tests independent of the model being used.
    describe('with a reasoning model', () => {
        const thinkingBlock = { type: 'thinking', thinking: [{ type: 'text', text: 'Let me think' }] }

        async function withMockedResponse<T>(body: string, operation: () => Promise<T>): Promise<T> {
            const originalFetch = globalThis.fetch
            globalThis.fetch = jest.fn().mockResolvedValue(new Response(body, { status: 200 })) as jest.MockedFunction<typeof fetch>

            try {
                return await operation()
            } finally {
                globalThis.fetch = originalFetch
            }
        }

        test('should return only the text blocks', async () => {
            const body = JSON.stringify({
                choices: [{ message: { content: [thinkingBlock, { type: 'text', text: 'La riunione' }] } }]
            })

            expect(await withMockedResponse(body, () => provider.translateText('The meeting'))).toBe('La riunione')
        })

        test('should stream only the text blocks', async () => {
            const body = ['', [thinkingBlock], [thinkingBlock, { type: 'text', text: 'La ' }], 'riunione']
                .map(content => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`)
                .join('') + 'data: [DONE]\n\n'
            const chunks: string[] = []

            const output = await withMockedResponse(body,
                () => streamingProvider.summarizeText('The meeting', chunk => chunks.push(chunk)))

            expect(output).toBe('La riunione')
            expect(chunks).toEqual(['La ', 'riunione'])
        })
    })
})

// OllamaProvider tests
describe('OllamaProvider', () => {
    configs.llmProvider = 'ollama'

    const provider = ProviderFactory.getInstance(configs)
    const streamingProvider = ProviderFactory.getInstance({ ...configs, streamResponses: true })

    // Runs a translation with the given reasoning effort against a mocked
    // fetch and returns the JSON body of the issued REQUEST; the real fetch
    // is restored right away, since the other tests talk to the local instance.
    async function captureRequestBody(reasoningEffort: ConfigType['ollama']['reasoningEffort']): Promise<Record<string, unknown>> {
        const originalFetch = globalThis.fetch
        const fetchMock = jest.fn().mockResolvedValue(new Response(JSON.stringify({
            choices: [{ message: { content: 'translated text' } }]
        }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
        })) as jest.MockedFunction<typeof fetch>
        globalThis.fetch = fetchMock

        try {
            const mockedProvider = new OllamaProvider({ ...configs, ollama: { ...configs.ollama, reasoningEffort } })
            await mockedProvider.translateText('Esempio di testo da tradurre')

            return JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string)
        } finally {
            globalThis.fetch = originalFetch
        }
    }

    test('should be an instance of OllamaProvider', () => {
        expect(provider).toBeInstanceOf(OllamaProvider)
    })

    test('should be able to analyze the intent of a text', async () => {
        const output = await provider.analyzeTextIntent('Example of text to analyze')
        expect(typeof output).toBe('string')
    })

    test('should be able to apply a custom promt to the text', async () => {
        const output = await provider.applyCustomPrompt('Reverse the order of the words in the text', 'text of example')
        expect(typeof output).toBe('string')
    })

    test('should be able to explain a text', async () => {
        const output = await provider.explainText('Example of text to explain')
        expect(typeof output).toBe('string')
    })

    test('should be able to rephrase a text', async () => {
        const output = await provider.rephraseText('Example of text to rephrase', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest how to improve a text', async () => {
        const output = await provider.suggestImprovementsForText('Example of text to improve')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest a reply from text', async () => {
        const output = await provider.suggestReplyFromText('Example of text for which to request a suggestion for a reply', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to summarize text', async () => {
        const output = await provider.summarizeText('Example of text to summarize')
        expect(typeof output).toBe('string')
    })

    test('should be able to translate text', async () => {
        // 'Esempio di testo da tradurre' is Italian for 'Example of text to translate'
        const output = await provider.translateText('Esempio di testo da tradurre')
        expect(typeof output).toBe('string')
    })

    test('should be able to check text for errors', async () => {
        const output = await provider.checkTextForErrors('This text contains some ERORS to find')
        expect(typeof output).toBe('string')
    })

    test('should be able to stream the generated text', async () => {
        const chunks: string[] = []
        const output = await streamingProvider.summarizeText('Example of a text long enough to be summarized in more than a single fragment, so that the answer is actually delivered in several pieces', chunk => chunks.push(chunk))

        // Receiving more than one fragment is what tells the streaming apart
        // from a response delivered all at once at the end.
        expect(chunks.length).toBeGreaterThan(1)

        // The pieces handed over while generating have to add up to exactly the
        // text returned at the end, so that the two paths stay interchangeable.
        expect(chunks.join('')).toBe(output)
    })

    test('should send the selected reasoning effort', async () => {
        const requestBody = await captureRequestBody('none')
        expect(requestBody.reasoning_effort).toBe('none')
    })

    test('should omit the reasoning effort when the model default is selected', async () => {
        const requestBody = await captureRequestBody('default')
        expect(requestBody).not.toHaveProperty('reasoning_effort')
    })
})

// OpenAiGptProvider tests
describe('OpenAiGptProvider', () => {
    configs.llmProvider = 'openai'
    configs.openai.apiKey = process.env.openai_api_key as string

    // The default model does not accept the temperature: as the options page
    // does, null is passed so that the parameter is omitted from the requests.
    const provider = ProviderFactory.getInstance({ ...configs, temperature: null })
    const streamingProvider = ProviderFactory.getInstance({ ...configs, temperature: null, streamResponses: true })

    test('should be an instance of OpenAiGptProvider', () => {
        expect(provider).toBeInstanceOf(OpenAiGptProvider)
    })

    test('should be able to analyze the intent of a text', async () => {
        const output = await provider.analyzeTextIntent('Example of text to analyze')
        expect(typeof output).toBe('string')
    })

    test('should be able to apply a custom promt to the text', async () => {
        const output = await provider.applyCustomPrompt('Reverse the order of the words in the text', 'text of example')
        expect(typeof output).toBe('string')
    })

    test('should be able to explain a text', async () => {
        const output = await provider.explainText('Example of text to explain')
        expect(typeof output).toBe('string')
    })

    test('should be able to modate text', async () => {
        const output = await provider.moderateText('Example of text to moderate')

        // Verify that the output is an object
        expect(typeof output).toBe('object')
        expect(output).not.toBeNull()

        // Verify that each key is a string and each value is a number
        Object.entries(output).forEach(([key, value]) => {
            expect(typeof key).toBe('string')
            expect(typeof value).toBe('number')
        })
    })

    test('should be able to generate audio from text', async () => {
        const output = await provider.getSpeechFromText('Example of text to speach')
        expect(output).toBeInstanceOf(Blob)
        expect(output.type).toBe('audio/wav')

        // The WAV header has to describe exactly the audio that follows it
        const header = new DataView(await output.arrayBuffer())
        expect(output.size).toBeGreaterThan(44)
        expect(header.getUint32(40, true)).toBe(output.size - 44)
    })

    test('should support the audio generation and list its voices', async () => {
        expect(provider.canSpeechFromText()).toBe(true)
        expect(await provider.getSpeechVoices(configs.openai.text2speech.model)).toContainEqual({ id: 'marin', name: 'Marin' })
    })

    test('should report the reason when the audio cannot be generated', async () => {
        const text2speech = { ...configs.openai.text2speech, voice: 'onyx' }
        const invalidProvider = ProviderFactory.getInstance({ ...configs, llmProvider: 'openai', openai: { ...configs.openai, text2speech } })
        await expect(invalidProvider.getSpeechFromText('Example')).rejects.toThrow('onyx')
    })

    test('should interrupt the audio generation on timeout', async () => {
        const slowProvider = ProviderFactory.getInstance({ ...configs, llmProvider: 'openai', servicesTimeout: 0.001 })
        await expect(slowProvider.getSpeechFromText('Example')).rejects.toHaveProperty('name', 'AbortError')
    })

    test('should be able to rephrase a text', async () => {
        const output = await provider.rephraseText('Example of text to rephrase', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest how to improve a text', async () => {
        const output = await provider.suggestImprovementsForText('Example of text to improve')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest a reply from text', async () => {
        const output = await provider.suggestReplyFromText('Example of text for which to request a suggestion for a reply', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to summarize text', async () => {
        const output = await provider.summarizeText('Example of text to summarize')
        expect(typeof output).toBe('string')
    })

    test('should be able to translate text', async () => {
        // 'Esempio di testo da tradurre' is Italian for 'Example of text to translate'
        const output = await provider.translateText('Esempio di testo da tradurre')
        expect(typeof output).toBe('string')
    })

    test('should be able to check text for errors', async () => {
        const output = await provider.checkTextForErrors('This text contains some ERORS to find')
        expect(typeof output).toBe('string')
    })

    test('should be able to stream the generated text', async () => {
        const chunks: string[] = []
        const output = await streamingProvider.summarizeText('Example of a text long enough to be summarized in more than a single fragment, so that the answer is actually delivered in several pieces', chunk => chunks.push(chunk))

        // Receiving more than one fragment is what tells the streaming apart
        // from a response delivered all at once at the end.
        expect(chunks.length).toBeGreaterThan(1)

        // The pieces handed over while generating have to add up to exactly the
        // text returned at the end, so that the two paths stay interchangeable.
        expect(chunks.join('')).toBe(output)
    })
})

// OpenAiCompatibleProvider tests
describe('OpenAiCompatibleProvider', () => {
    configs.llmProvider = 'openaicompatible'

    const provider = ProviderFactory.getInstance(configs)
    const streamingProvider = ProviderFactory.getInstance({ ...configs, streamResponses: true })

    test('should be an instance of OpenAiCompatibleProvider', () => {
        expect(provider).toBeInstanceOf(OpenAiCompatibleProvider)
    })

    test('should be able to analyze the intent of a text', async () => {
        const output = await provider.analyzeTextIntent('Example of text to analyze')
        expect(typeof output).toBe('string')
    })

    test('should be able to apply a custom promt to the text', async () => {
        const output = await provider.applyCustomPrompt('Reverse the order of the words in the text', 'text of example')
        expect(typeof output).toBe('string')
    })

    test('should be able to explain a text', async () => {
        const output = await provider.explainText('Example of text to explain')
        expect(typeof output).toBe('string')
    })

    test('should be able to rephrase a text', async () => {
        const output = await provider.rephraseText('Example of text to rephrase', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest how to improve a text', async () => {
        const output = await provider.suggestImprovementsForText('Example of text to improve')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest a reply from text', async () => {
        const output = await provider.suggestReplyFromText('Example of text for which to request a suggestion for a reply', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to summarize text', async () => {
        const output = await provider.summarizeText('Example of text to summarize')
        expect(typeof output).toBe('string')
    })

    test('should be able to translate text', async () => {
        // 'Esempio di testo da tradurre' is Italian for 'Example of text to translate'
        const output = await provider.translateText('Esempio di testo da tradurre')
        expect(typeof output).toBe('string')
    })

    test('should be able to check text for errors', async () => {
        const output = await provider.checkTextForErrors('This text contains some ERORS to find')
        expect(typeof output).toBe('string')
    })

    test('should be able to stream the generated text', async () => {
        const chunks: string[] = []
        const output = await streamingProvider.summarizeText('Example of a text long enough to be summarized in more than a single fragment, so that the answer is actually delivered in several pieces', chunk => chunks.push(chunk))

        // Receiving more than one fragment is what tells the streaming apart
        // from a response delivered all at once at the end.
        expect(chunks.length).toBeGreaterThan(1)

        // The pieces handed over while generating have to add up to exactly the
        // text returned at the end, so that the two paths stay interchangeable.
        expect(chunks.join('')).toBe(output)
    })
})

// OpenRouterProvider tests
describe('OpenRouterProvider', () => {
    configs.llmProvider = 'openrouter'
    configs.openrouter.apiKey = process.env.openrouter_api_key as string

    const provider = ProviderFactory.getInstance(configs)
    const streamingProvider = ProviderFactory.getInstance({ ...configs, streamResponses: true })

    test('should be an instance of OpenRouterProvider', () => {
        expect(provider).toBeInstanceOf(OpenRouterProvider)
    })

    test('should be able to analyze the intent of a text', async () => {
        const output = await provider.analyzeTextIntent('Example of text to analyze')
        expect(typeof output).toBe('string')
    })

    test('should be able to apply a custom promt to the text', async () => {
        const output = await provider.applyCustomPrompt('Reverse the order of the words in the text', 'text of example')
        expect(typeof output).toBe('string')
    })

    test('should be able to explain a text', async () => {
        const output = await provider.explainText('Example of text to explain')
        expect(typeof output).toBe('string')
    })

    test('should be able to rephrase a text', async () => {
        const output = await provider.rephraseText('Example of text to rephrase', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest how to improve a text', async () => {
        const output = await provider.suggestImprovementsForText('Example of text to improve')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest a reply from text', async () => {
        const output = await provider.suggestReplyFromText('Example of text for which to request a suggestion for a reply', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to summarize text', async () => {
        const output = await provider.summarizeText('Example of text to summarize')
        expect(typeof output).toBe('string')
    })

    test('should be able to translate text', async () => {
        // 'Esempio di testo da tradurre' is Italian for 'Example of text to translate'
        const output = await provider.translateText('Esempio di testo da tradurre')
        expect(typeof output).toBe('string')
    })

    test('should be able to check text for errors', async () => {
        const output = await provider.checkTextForErrors('This text contains some ERORS to find')
        expect(typeof output).toBe('string')
    })

    test('should be able to stream the generated text', async () => {
        const chunks: string[] = []
        const output = await streamingProvider.summarizeText('Example of a text long enough to be summarized in more than a single fragment, so that the answer is actually delivered in several pieces', chunk => chunks.push(chunk))

        // Receiving more than one fragment is what tells the streaming apart
        // from a response delivered all at once at the end.
        expect(chunks.length).toBeGreaterThan(1)

        // The pieces handed over while generating have to add up to exactly the
        // text returned at the end, so that the two paths stay interchangeable.
        expect(chunks.join('')).toBe(output)
    })
})

// vLLM tests
describe('VllmProvider', () => {
    configs.llmProvider = 'vllm'

    const provider = ProviderFactory.getInstance(configs)
    const streamingProvider = ProviderFactory.getInstance({ ...configs, streamResponses: true })

    test('should be an instance of VllmProvider', () => {
        expect(provider).toBeInstanceOf(VllmProvider)
    })

    test('should be able to analyze the intent of a text', async () => {
        const output = await provider.analyzeTextIntent('Example of text to analyze')
        expect(typeof output).toBe('string')
    })

    test('should be able to apply a custom promt to the text', async () => {
        const output = await provider.applyCustomPrompt('Reverse the order of the words in the text', 'text of example')
        expect(typeof output).toBe('string')
    })

    test('should be able to explain a text', async () => {
        const output = await provider.explainText('Example of text to explain')
        expect(typeof output).toBe('string')
    })

    test('should be able to rephrase a text', async () => {
        const output = await provider.rephraseText('Example of text to rephrase', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest how to improve a text', async () => {
        const output = await provider.suggestImprovementsForText('Example of text to improve')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest a reply from text', async () => {
        const output = await provider.suggestReplyFromText('Example of text for which to request a suggestion for a reply', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to summarize text', async () => {
        const output = await provider.summarizeText('Example of text to summarize')
        expect(typeof output).toBe('string')
    })

    test('should be able to translate text', async () => {
        // 'Esempio di testo da tradurre' is Italian for 'Example of text to translate'
        const output = await provider.translateText('Esempio di testo da tradurre')
        expect(typeof output).toBe('string')
    })

    test('should be able to check text for errors', async () => {
        const output = await provider.checkTextForErrors('This text contains some ERORS to find')
        expect(typeof output).toBe('string')
    })

    test('should be able to stream the generated text', async () => {
        const chunks: string[] = []
        const output = await streamingProvider.summarizeText('Example of a text long enough to be summarized in more than a single fragment, so that the answer is actually delivered in several pieces', chunk => chunks.push(chunk))

        // Receiving more than one fragment is what tells the streaming apart
        // from a response delivered all at once at the end.
        expect(chunks.length).toBeGreaterThan(1)

        // The pieces handed over while generating have to add up to exactly the
        // text returned at the end, so that the two paths stay interchangeable.
        expect(chunks.join('')).toBe(output)
    })
})

// XaiGrokProvider tests
describe('XaiGrokProvider', () => {
    configs.llmProvider = 'xai'
    configs.xai.apiKey = process.env.xai_api_key as string

    const provider = ProviderFactory.getInstance(configs)
    const streamingProvider = ProviderFactory.getInstance({ ...configs, streamResponses: true })

    test('should be an instance of XaiGrokProvider', () => {
        expect(provider).toBeInstanceOf(XaiGrokProvider)
    })

    test('should be able to analyze the intent of a text', async () => {
        const output = await provider.analyzeTextIntent('Example of text to analyze')
        expect(typeof output).toBe('string')
    })

    test('should be able to apply a custom promt to the text', async () => {
        const output = await provider.applyCustomPrompt('Reverse the order of the words in the text', 'text of example')
        expect(typeof output).toBe('string')
    })

    test('should be able to explain a text', async () => {
        const output = await provider.explainText('Example of text to explain')
        expect(typeof output).toBe('string')
    })

    test('should be able to rephrase a text', async () => {
        const output = await provider.rephraseText('Example of text to rephrase', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest how to improve a text', async () => {
        const output = await provider.suggestImprovementsForText('Example of text to improve')
        expect(typeof output).toBe('string')
    })

    test('should be able to suggest a reply from text', async () => {
        const output = await provider.suggestReplyFromText('Example of text for which to request a suggestion for a reply', 'shortened')
        expect(typeof output).toBe('string')
    })

    test('should be able to summarize text', async () => {
        const output = await provider.summarizeText('Example of text to summarize')
        expect(typeof output).toBe('string')
    })

    test('should be able to translate text', async () => {
        // 'Esempio di testo da tradurre' is Italian for 'Example of text to translate'
        const output = await provider.translateText('Esempio di testo da tradurre')
        expect(typeof output).toBe('string')
    })

    test('should be able to check text for errors', async () => {
        const output = await provider.checkTextForErrors('This text contains some ERORS to find')
        expect(typeof output).toBe('string')
    })

    test('should be able to stream the generated text', async () => {
        const chunks: string[] = []
        const output = await streamingProvider.summarizeText('Example of a text long enough to be summarized in more than a single fragment, so that the answer is actually delivered in several pieces', chunk => chunks.push(chunk))

        // Receiving more than one fragment is what tells the streaming apart
        // from a response delivered all at once at the end.
        expect(chunks.length).toBeGreaterThan(1)

        // The pieces handed over while generating have to add up to exactly the
        // text returned at the end, so that the two paths stay interchangeable.
        expect(chunks.join('')).toBe(output)
    })
})

// Service timeout while streaming, on a mocked fetch: one provider for each
// implementation of the stream parsing.
describe('Service timeout while streaming', () => {
    // [provider, reasoning event, text event]
    const cases: [string, object, object][] = [
        ['mistral',
            { choices: [{ delta: { content: [{ type: 'thinking', thinking: [] }] } }] },
            { choices: [{ delta: { content: 'a' } }] }],
        ['openai',
            { type: 'response.reasoning_summary_text.delta', delta: 'x' },
            { type: 'response.output_text.delta', delta: 'a' }],
        ['anthropic',
            { type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: 'x' } },
            { type: 'content_block_delta', delta: { type: 'text_delta', text: 'a' } }],
        ['google',
            { candidates: [{ content: { parts: [{ thought: true, text: 'x' }] } }] },
            { candidates: [{ content: { parts: [{ text: 'a' }] } }] }]
    ]

    // Sends an event every 50 ms, against a timeout of 200 ms
    async function streamEvents(llmProvider: string, events: object[]): Promise<string> {
        const originalFetch = globalThis.fetch
        globalThis.fetch = (async (_url: string, { signal }: RequestInit) => new Response(new ReadableStream({
            async start(controller) {
                signal!.addEventListener('abort', () => controller.error(signal!.reason))

                for (const event of events) {
                    if (signal!.aborted) {
                        return
                    }

                    controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`))
                    await new Promise(resolve => setTimeout(resolve, 50))
                }

                if (!signal!.aborted) {
                    controller.close()
                }
            }
        }))) as typeof fetch

        try {
            return await ProviderFactory.getInstance({ ...configs, llmProvider, servicesTimeout: 0.2, streamResponses: true })
                .summarizeText('Example of text', () => {})
        } finally {
            globalThis.fetch = originalFetch
        }
    }

    test.each(cases)('should expire while %s is only sending its reasoning', async (name, reasoning, text) => {
        await expect(streamEvents(name, [...Array(10).fill(reasoning), text])).rejects.toMatchObject({ name: 'AbortError' })
    })

    test.each(cases)('should not interrupt an answer already started by %s', async (name, _reasoning, text) => {
        expect(await streamEvents(name, Array(10).fill(text))).toBe('a'.repeat(10))
    })
})
