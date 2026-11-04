import { ConfigType } from './configType'
import { mask } from '@yellowsakura/js-pii-mask'

/**
 * Retrieve data from browser storage for a specific key.
 * Returns null if no data is found or an error occurs.
 *
 * @param {string} key - The key to retrieve data from storage.
 *
 * @returns A promise that resolves with the retrieved data, or null if an error
 *          occurs.
 */
export async function getConfig(key: string): Promise<any | null> {
    let config: any = null

    try {
        config = (await browser.storage.sync.get(key))[key]
    } catch (error) {
        logMessage(`An error occurred while retrieving the config for ${key}: ${error}`, 'error')
    }

    return config
}

/**
 * Retrieve all data from browser storage.
 * Returns null if no data is found or an error occurs.
 *
 * @returns A promise that resolves with the retrieved data, or null if an error
 *          occurs.
 */
export async function getConfigs(): Promise<ConfigType> | null {
    let configs: any = null

    try {
        configs = await browser.storage.sync.get(null)
    } catch (error) {
        logMessage(`An error occurred while retrieving configs: ${error}`, 'error')
    }

    return configs
}

/**
 * Retrieves the content of the currently displayed message.
 *
 * This function asynchronously fetches the content of the currently displayed
 * message.
 * It retrieves the message content in both HTML and plain text format, and
 * returns the plain text content.
 * If the plain text content is not available, it attempts to extract it from
 * the HTML content.
 *
 * @param {number} tabId - Optional tab ID to retrieve the message from.
 *        If not provided, falls back to querying the active tab in the
 *        current window via messenger.tabs.query.
 *
 * @returns A Promise resolving to the plain text content of the current message.
 */
export async function getCurrentMessageContent(tabId?: number): Promise<string> {
    const resolvedTabId = tabId ?? (await messenger.tabs.query({ active: true, currentWindow: true }))[0].id

    // The text of the current message is retrieved by distinguishing two cases:
    // whether we are dealing with an email being viewed, or whether we are in the
    // case of an email being created or edited.
    //
    // The second scenario is considered only if the messageDisplayed variable is
    // not valid.
    const messageDisplayed = await getDisplayedMessage(resolvedTabId)
    const composeDetails = !messageDisplayed ? await messenger.compose.getComposeDetails(resolvedTabId) : null

    let fullHtml = null
    let fullPlain = null
    let subject = null

    // Case: Email viewing -->
    if(messageDisplayed) {
        // @ts-expect-error - Thunderbird 128+ introduce listInlineTextParts
        const textParts = await messenger.messages.listInlineTextParts(messageDisplayed.id)

        // Find the text/html and text/plain parts
        for (const part of textParts) {
            if (part.contentType?.toLowerCase() === 'text/html') {
                fullHtml = part.content
            } else if (part.contentType?.toLowerCase() === 'text/plain') {
                fullPlain = part.content
            }
        }

        // Get the message subject
        subject = (await messenger.messages.get(messageDisplayed.id)).subject
    }
    // <-- case: Email viewing
    // Case: Email creation or edit -->
    else if(composeDetails) {
        fullHtml = composeDetails.body
        fullPlain = composeDetails.plainTextBody
        subject = composeDetails.subject
    }
    // <-- case: Email creation or edit

    if(fullPlain == null && fullHtml) {
        // @ts-expect-error - Thunderbird 128+ introduce messengerUtilities
        fullPlain = await messenger.messengerUtilities.convertToPlainText(fullHtml)
    }

    // PII Mask
    const isMaskPiiEnabled: boolean = await getConfig('maskPii')
    const isMaskPiiNlpEnabled: boolean = await getConfig('maskPiiNlp')

    // Remove link (https and https), newlines and extra spaces before returning
    // the plain text
    if(fullPlain) {
        fullPlain = fullPlain
            .replace(/https?:\/\/[^\s]+/g, '')  // Remove URL
            .replace(/[\r\n]+/g, ' ')           // Replace newlines with space
            .replace(/\s{2,}/g, ' ')            // Replace multiple spaces with a single space
            .trim()                             // Remove leading/trailing spaces

        if(isMaskPiiEnabled) {
            logMessage('Masking PII for body...', 'debug')
            fullPlain = mask(fullPlain, { nlp: isMaskPiiNlpEnabled })
        }
    }

    if(subject && isMaskPiiEnabled) {
        logMessage('Masking PII for subject...', 'debug')
        subject = mask(subject, { nlp: isMaskPiiNlpEnabled })
    }

    return `Subject: ${subject} - Body: ${fullPlain}`
}

/**
 * Returns the message displayed in the specified tab, or null if none is.
 *
 * getDisplayedMessages() returns a MessageList ({ id, messages }), which
 * @types/thunderbird-webext-browser types as an array of headers, hence the
 * cast. When several messages are displayed, the first one is used.
 *
 * @param {number} tabId - The tab to check.
 *
 * @returns The header of the displayed message, or null.
 */
async function getDisplayedMessage(tabId: number): Promise<messenger.messages.MessageHeader | null> {
    try {
        const messageList = await messenger.messageDisplay.getDisplayedMessages(tabId) as unknown as
            { messages: messenger.messages.MessageHeader[] }

        return messageList?.messages?.[0] ?? null
    }
    catch {
        // A tab that cannot display messages, such as a compose window, is
        // simply a tab with no displayed message: the caller falls back to
        // the compose details.
        return null
    }
}

/**
 * Checks if a message is currently displayed in the active tab.
 * @returns True if a message is displayed, false otherwise.
 */
export async function isMessageDisplayed(): Promise<boolean> {
    const tabs = await messenger.tabs.query({ active: true, currentWindow: true })
    const messageDisplayed = await getDisplayedMessage(tabs[0].id)

    return !!messageDisplayed;
}

/**
 * Checks if the specified tab is a compose window.
 *
 * @param {number} tabId - Optional tab ID to check.
 *        If not provided, falls back to querying the active tab in the current
 *        window via messenger.tabs.query.
 *
 * @returns True if the tab is a compose window, false otherwise.
 */
export async function isComposeDisplayed(tabId?: number): Promise<boolean> {
    const resolvedTabId = tabId ?? (await messenger.tabs.query({ active: true, currentWindow: true }))[0].id

    try {
        const composeDetails = await messenger.compose.getComposeDetails(resolvedTabId)
        return !!composeDetails;
    }
    catch (error) {
        // If the active tab is not a compose window (e.g., it's a message
        // display window), the messenger.compose.getComposeDetails() call
        // will throw an exception "Invalid compose tab: 1", which is caught
        // and handled by returning false.
        return false
    }
}

/**
 * Retrieves the extended name of a language based on its code.
 *
 * @param {string} languageCode - The language code (e.g., 'en' for English).
 * @param {string} locale - The locale used to format the language name, e.g.,
 *         'it' to display names in Italian.
 *          If not specified, 'en' (English) is used as the default.
 *
 * @returns {string } The extended name of the language if found, otherwise
 *          empty string.
 */
export function getLanguageNameFromCode(languageCode: string, locale: string = 'en'): string {
    const languageNames = new Intl.DisplayNames([locale], { type: 'language' })

    try {
        return languageNames.of(languageCode) as string
    } catch (error) {
        logMessage(`Error in retrieving the language name from the code: ${error}`, 'error')
        return ''
    }
}

/**
 * Localizes HTML nodes with the 'data-l10n-ref' attribute.
 *
 * This function searches for all HTML nodes with the 'data-l10n-ref' attribute and
 * sets their inner HTML with the corresponding localized message obtained from the
 * internationalization message management module.
 *
 * @returns {void}
 */
export function localizeNodes(): void {
    document.querySelectorAll('[data-l10n-ref]').forEach((node: Element) => {
        const l10nRef = node.getAttribute('data-l10n-ref')
        node.innerHTML = messenger.i18n.getMessage(l10nRef)
    })
}

/**
 * The console methods available for logging, restricted to a union so that the
 * value can be used to index the Console object.
 */
export type LogMethod = 'debug' | 'error' | 'info' | 'log' | 'warn'

/**
 * Logs a message to the console if the debug mode is enabled.
 *
 * This function checks the configuration for the 'debugMode' setting.
 * If 'debugMode' is true, it will log the provided message using the specified 
 * console method (e.g., 'log', 'error', 'warn', 'info').
 *
 * @param {string} message - The message to log to the console.
 * @param {LogMethod} method - The console method to use for logging. Defaults to 'log'.
 *
 * @returns A promise that resolves to void.
 */
export async function logMessage(message: string, method: LogMethod = 'log'): Promise<void> {
    const isDebugModeEnabled: boolean = await getConfig('debugMode')

    if (isDebugModeEnabled === true) {
        console[method](`AI Mail Support: ${message}`)
    }
}

/**
 * Sends a message to the specified tab.
 *
 * A delivery failure is logged and swallowed: the target tab may well be gone
 * by the time an answer is ready, and while streaming the same request sends
 * many messages, so a rejection left unhandled would be a recurring one.
 *
 * @param {number} tabId - The ID of the target tab
 * @param message - The message payload, which must be one of:
 *        - { type: string; content: Blob | string | { [key: string]: number } }
 *          for structured messages with content
 *        - { type: string }
 *          for the messages that only mark a state change, like the beginning
 *          and the end of a streamed answer
 *        - { type: 'setComposeMode'; isCompose: boolean }
 *          to notify about compose mode state changes
 *        - { showPromptDisplay: boolean }
 *          to toggle prompt display visibility
 *
 * @returns A Promise that resolves once the message has been sent, or once the
 *          failure has been logged
 */
export async function sendMessageToTab(
    tabId: number,
    message:
        | { type: string; content: Blob | string | { [key: string]: number } }
        | { type: string }
        | { type: 'setComposeMode'; isCompose: boolean }
        | { showPromptDisplay: boolean }
): Promise<void> {
    try {
        await browser.tabs.sendMessage(tabId, message)
    } catch (error) {
        logMessage(`Unable to deliver a message to the tab ${tabId}: ${error}`, 'debug')
    }
}