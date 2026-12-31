/**
 * Text to speech settings, shared by every provider supporting it.
 */
export interface Text2SpeechConfig {
    model: string
    voice: string
    // Applied by the player, not by the provider
    speed: number
}

/**
 * Interface representing the configuration settings.
 */
export interface ConfigType {
    mainUserLanguageCode: string
    translationLanguageCodes: string[] // Array of ISO 639-1 codes (e.g. ['en', 'it', 'fr'])
    llmProvider: string

    // A null value means that the currently selected model does not accept the
    // temperature parameter at all (e.g. Anthropic Opus 5 or OpenAI GPT-5.5),
    // in which case it must not be sent with the request.
    temperature: number | null
    servicesTimeout: number

    // Whether the answers are shown progressively, as the model generates
    // them, instead of appearing all at once when the generation is over.
    streamResponses: boolean
    maskPii: boolean
    // PII NLP-based detection (Only meaningful while maskPii is enabled)
    maskPiiNlp: boolean
    debugMode: boolean

    anthropic: {
        apiKey: string
        model: string
    }

    deepseek: {
        apiKey: string
        model: string
    }

    google: {
        apiKey: string
        model: string
        reasoningEffort?: 'off' | 'low' | 'medium' | 'high'
    }

    groq: {
        apiKey: string
        model: string
    }

    lms: {
        serviceUrl: string
        model: string
    }

    mistral: {
        apiKey: string
        model: string
        text2speech: Text2SpeechConfig
    }

    ollama: {
        serviceUrl: string
        model: string
        reasoningEffort?: 'default' | 'none' | 'low' | 'medium' | 'high' | 'max'
    }

    openai: {
        apiKey: string
        organizationId: string
        model: string

        text2speech: Text2SpeechConfig
    }

    // Generic provider for any service exposing an OpenAI-compatible API
    // (llama.cpp, vLLM, ...), fully described by its own configuration.
    openaicompatible: {
        serviceUrl: string
        model: string
        apiKey: string
    }

    openrouter: {
        apiKey: string
        model: string
    }

    vllm: {
        serviceUrl: string
        model: string
        apiKey: string
    }

    xai: {
        apiKey: string
        model: string
    }
}
