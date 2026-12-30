import { ProviderFactory } from './llmProviders/providerFactory'
import { GenericProvider, StreamCallback } from './llmProviders/genericProvider'
import { getConfig, getConfigs, getCurrentMessageContent, getLanguageNameFromCode, isComposeDisplayed, logMessage, sendMessageToTab } from './helpers/utils'

// The array contains references to the menus of any custom languages selected
// by the user for which a translation is requested.
let translationMenuItemIds: (number | string)[] = []

/**
 * Requests currently in flight, keyed by the tab that originated them, so that
 * the stop button of the response panel can interrupt the right one.
 *
 * `isDiscarded` marks a request whose output must no longer reach the tab,
 * because the panel displaying it has been closed.
 */
const pendingRequests = new Map<number, { provider: GenericProvider, isStoppedByUser: boolean, isDiscarded: boolean }>()

/**
 * How long the generated text is accumulated before being sent to the tab.
 *
 * Forwarding every single fragment would mean one message per token, which is
 * far more than the panel needs to look responsive.
 */
const STREAM_FLUSH_INTERVAL = 100

/**
 * How often keepAlive() restarts the idle timer of the background, in
 * milliseconds: it has to stay below the 30 seconds of Thunderbird.
 */
const KEEP_ALIVE_INTERVAL = 20000

// Menu entry IDs, shared by setupMenus(), the click handler and
// updateMenuVisibility().
const menuIdAnalyzeIntent = 'aiAnalyzeIntent'
const menuIdExplain = 'aiExplain'
const menuIdSummarize = 'aiSummarize'
const subMenuIdRephrase = 'aiSubMenuRephrase'
const menuIdRephraseStandard = 'aiRephraseStandard'
const menuIdRephraseFluid = 'aiRephraseFluid'
const menuIdRephraseCreative = 'aiRephraseCreative'
const menuIdRephraseSimple = 'aiRephraseSimple'
const menuIdRephraseFormal = 'aiRephraseFormal'
const menuIdRephraseAcademic = 'aiRephraseAcademic'
const menuIdRephraseExpanded = 'aiRephraseExpanded'
const menuIdRephraseShortened = 'aiRephraseShortened'
const menuIdRephrasePolite = 'aiRephrasePolite'
const subMenuIdSuggestReply = 'aiSubMenuSuggestReply'
const menuIdSuggestReplyStandard = 'aiSuggestReplyStandard'
const menuIdSuggestReplyFluid = 'aiSuggestReplyFluid'
const menuIdSuggestReplyCreative = 'aiSuggestReplyCreative'
const menuIdSuggestReplySimple = 'aiSuggestReplySimple'
const menuIdSuggestReplyFormal = 'aiSuggestReplyFormal'
const menuIdSuggestReplyAcademic = 'aiSuggestReplyAcademic'
const menuIdSuggestReplyExpanded = 'aiSuggestReplyExpanded'
const menuIdSuggestReplyShortened = 'aiSuggestReplyShortened'
const menuIdSuggestReplyPolite = 'aiSuggestReplyPolite'
const subMenuIdSummarize = 'aiSubMenuSummarize'
const menuIdSummarizeAndText2Speech = 'aiSummarizeAndText2Speech'
const menuIdText2Speech = 'aiText2Speech'
const menuIdTranslate = 'aiTranslate'
const subMenuIdTranslateAnd = 'aiSubMenuTranslate'
const menuIdTranslateAndSummarize = 'aiTranslateAndSummarize'
const menuIdTranslateAndText2Speech = 'aiTranslateAndText2Speech'
const menuIdTranslateSeparator = 'aiTranslateSeparator'
const menuIdModerate = 'aiModerate'
const menuIdCheckErrors = 'aiCheckErrors'
const menuIdSuggestImprovements = 'aiSuggestImprovements'
const menuIdCustomPrompt = 'aiCustomPrompt'
const menuIdOptions = 'aiOptions'

/**
 * Creates all the menu entries from scratch.
 *
 * The background is an event page: the script runs again at every wake-up,
 * while the menus created before may still exist. Removing them first avoids
 * "duplicate ID" errors and realigns the dynamic translation entries.
 */
async function setupMenus(): Promise<void> {
    await messenger.menus.removeAll()
    translationMenuItemIds = []

    messenger.menus.create({
        id: menuIdAnalyzeIntent,
        title: browser.i18n.getMessage('mailAnalyzeIntent'),
        contexts: [
            'compose_action_menu'
        ]
    })

    messenger.menus.create({
        id: menuIdExplain,
        title: browser.i18n.getMessage('mailExplain'),
        contexts: [
            'compose_action_menu',
            'message_display_action_menu',
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdSummarize,
        title: browser.i18n.getMessage('mailSummarize'),
        contexts: [
            'compose_action_menu',
            'message_display_action_menu',
            'selection'
        ]
    })

    // Rephrase submenu -->
    messenger.menus.create({
        id: subMenuIdRephrase,
        title: browser.i18n.getMessage('mailRephrase'),
        contexts: [
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdRephraseStandard,
        title: browser.i18n.getMessage('mailRephrase.standard'),
        parentId: subMenuIdRephrase,
        contexts: [
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdRephraseFluid,
        title: browser.i18n.getMessage('mailRephrase.fluid'),
        parentId: subMenuIdRephrase,
        contexts: [
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdRephraseCreative,
        title: browser.i18n.getMessage('mailRephrase.creative'),
        parentId: subMenuIdRephrase,
        contexts: [
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdRephraseSimple,
        title: browser.i18n.getMessage('mailRephrase.simple'),
        parentId: subMenuIdRephrase,
        contexts: [
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdRephraseFormal,
        title: browser.i18n.getMessage('mailRephrase.formal'),
        parentId: subMenuIdRephrase,
        contexts: [
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdRephraseAcademic,
        title: browser.i18n.getMessage('mailRephrase.academic'),
        parentId: subMenuIdRephrase,
        contexts: [
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdRephraseExpanded,
        title: browser.i18n.getMessage('mailRephrase.expanded'),
        parentId: subMenuIdRephrase,
        contexts: [
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdRephraseShortened,
        title: browser.i18n.getMessage('mailRephrase.shortened'),
        parentId: subMenuIdRephrase,
        contexts: [
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdRephrasePolite,
        title: browser.i18n.getMessage('mailRephrase.polite'),
        parentId: subMenuIdRephrase,
        contexts: [
            'selection'
        ]
    })
    // <-- rephrase submenu

    // Suggest reply submenu -->
    messenger.menus.create({
        id: subMenuIdSuggestReply,
        title: browser.i18n.getMessage('mailSuggestReply'),
        contexts: [
            'compose_action_menu'
        ]
    })

    messenger.menus.create({
        id: menuIdSuggestReplyStandard,
        title: browser.i18n.getMessage('mailSuggestReply.standard'),
        parentId: subMenuIdSuggestReply,
        contexts: [
            'compose_action_menu'
        ]
    })

    messenger.menus.create({
        id: menuIdSuggestReplyFluid,
        title: browser.i18n.getMessage('mailSuggestReply.fluid'),
        parentId: subMenuIdSuggestReply,
        contexts: [
            'compose_action_menu'
        ]
    })

    messenger.menus.create({
        id: menuIdSuggestReplyCreative,
        title: browser.i18n.getMessage('mailSuggestReply.creative'),
        parentId: subMenuIdSuggestReply,
        contexts: [
            'compose_action_menu'
        ]
    })

    messenger.menus.create({
        id: menuIdSuggestReplySimple,
        title: browser.i18n.getMessage('mailSuggestReply.simple'),
        parentId: subMenuIdSuggestReply,
        contexts: [
            'compose_action_menu'
        ]
    })

    messenger.menus.create({
        id: menuIdSuggestReplyFormal,
        title: browser.i18n.getMessage('mailSuggestReply.formal'),
        parentId: subMenuIdSuggestReply,
        contexts: [
            'compose_action_menu'
        ]
    })

    messenger.menus.create({
        id: menuIdSuggestReplyAcademic,
        title: browser.i18n.getMessage('mailSuggestReply.academic'),
        parentId: subMenuIdSuggestReply,
        contexts: [
            'compose_action_menu'
        ]
    })

    messenger.menus.create({
        id: menuIdSuggestReplyExpanded,
        title: browser.i18n.getMessage('mailSuggestReply.expanded'),
        parentId: subMenuIdSuggestReply,
        contexts: [
            'compose_action_menu'
        ]
    })

    messenger.menus.create({
        id: menuIdSuggestReplyShortened,
        title: browser.i18n.getMessage('mailSuggestReply.shortened'),
        parentId: subMenuIdSuggestReply,
        contexts: [
            'compose_action_menu'
        ]
    })

    messenger.menus.create({
        id: menuIdSuggestReplyPolite,
        title: browser.i18n.getMessage('mailSuggestReply.polite'),
        parentId: subMenuIdSuggestReply,
        contexts: [
            'compose_action_menu'
        ]
    })
    // <-- suggest reply submenu

    // Summarize submenu -->
    messenger.menus.create({
        id: subMenuIdSummarize,
        title: browser.i18n.getMessage('mailSummarizeAnd'),
        contexts: [
            'message_display_action_menu',
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdSummarizeAndText2Speech,
        title: browser.i18n.getMessage('mailListen'),
        parentId: subMenuIdSummarize,
        contexts: [
            'message_display_action_menu',
            'selection'
        ]
    })
    // <-- summarize submenu

    messenger.menus.create({
        id: menuIdText2Speech,
        title: browser.i18n.getMessage('mailListen'),
        contexts: [
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdTranslate,
        title: browser.i18n.getMessage('mailTranslate'),
        contexts: [
            'message_display_action_menu',
            'selection'
        ]
    })

    // Translate submenu -->
    messenger.menus.create({
        id: subMenuIdTranslateAnd,
        title: browser.i18n.getMessage('mailTranslateAnd'),
        contexts: [
            'message_display_action_menu',
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdTranslateAndSummarize,
        title: browser.i18n.getMessage('mailSummarizeAndAfter'),
        parentId: subMenuIdTranslateAnd,
        contexts: [
            'message_display_action_menu',
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdTranslateAndText2Speech,
        title: browser.i18n.getMessage('mailListenAndAfter'),
        parentId: subMenuIdTranslateAnd,
        contexts: [
            'message_display_action_menu',
            'selection'
        ]
    })

    // Separator for the message display action menu
    messenger.menus.create({
        id: menuIdTranslateSeparator,
        type: 'separator',
        parentId: subMenuIdTranslateAnd,
        contexts: [
            'message_display_action_menu',
            'selection'
        ],
        visible: false
    })

    // Translations into the (optional) target languages selected by the user
    await updateMenuWithUserTranslationPreferences()
    // <-- translate submenu

    messenger.menus.create({
        id: menuIdModerate,
        title: browser.i18n.getMessage('mailModerate'),
        contexts: [
            'message_display_action_menu'
        ]
    })

    messenger.menus.create({
        id: menuIdCheckErrors,
        title: browser.i18n.getMessage('mailCheckErrors'),
        contexts: [
            'compose_action_menu',
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdSuggestImprovements,
        title: browser.i18n.getMessage('mailSuggestImprovements'),
        contexts: [
            'compose_action_menu',
            'message_display_action_menu',
            'selection'
        ]
    })

    messenger.menus.create({
        id: menuIdCustomPrompt,
        title: browser.i18n.getMessage('mailCustomPrompt'),
        contexts: [
            'compose_action_menu',
            'message_display_action_menu'
        ]
    })

    // Separator for the message display action menu
    messenger.menus.create({
        id: 'aiMessageDisplayActionMenuSeparator1',
        type: 'separator',
        contexts: [
            'message_display_action_menu'
        ]
    })

    messenger.menus.create({
        id: menuIdOptions,
        title: browser.i18n.getMessage('options'),
        contexts: [
            'message_display_action_menu'
        ]
    })

    // Invocation of the method to handle the visibility of menu options based on the
    // user-selected LLM.
    // This ensures that all menu items are properly handled at add-on startup.
    await updateMenuVisibility()
}

// Handlers needing the menus wait for this promise, since an incoming event may
// be the very one that woke the background up.
const menusReady = setupMenus()

// Register a listener for the menus.onClicked events
messenger.menus.onClicked.addListener(async (info: messenger.menus.OnClickData, tab: messenger.tabs.Tab) => {
    // Capture the originating tab ID so that the response is always sent back
    // to the tab where the request was initiated, even if the user switches
    // tabs while the LLM is processing.
    const tabId = tab.id

    // Handling menu actions that only open UI panels without LLM processing:
    // - Options: opens the add-on settings page
    // - Custom prompt: shows the prompt input popup (LLM processing is
    //   deferred until the user submits the prompt via onMessage listener)
    // -->
    if([menuIdOptions, menuIdCustomPrompt].includes(info.menuItemId as string)) {
        if(info.menuItemId == menuIdOptions) {
            browser.runtime.openOptionsPage()
        }
        else if(info.menuItemId == menuIdCustomPrompt) {
            sendMessageToTab(tabId, {showPromptDisplay: true})
        }

        return
    }
    // <-- handling menu actions that only open UI panels

    const configs = await getConfigs()
    const llmProvider = ProviderFactory.getInstance(configs)

    // Retrieving text for LLM processing regardless of the user-requested option,
    // with the application of the general "thinking" output.
    sendMessageToTab(tabId, { type: 'thinking', content: messenger.i18n.getMessage('thinking') })
    const textToBeProcessed = info.selectionText ?? await getCurrentMessageContent(tabId)

    if (textToBeProcessed == null) {
        sendMessageToTab(tabId, { type: 'showError', content: messenger.i18n.getMessage('errorTextNotFound') })
        return
    }

    // Determine if we're in compose mode and notify the content script first
    const isCompose = await isComposeDisplayed(tabId)
    sendMessageToTab(tabId, { type: 'setComposeMode', isCompose: isCompose })

    if(info.menuItemId == menuIdAnalyzeIntent) {
        await runTextOperation(tabId, llmProvider,
            onChunk => llmProvider.analyzeTextIntent(textToBeProcessed, onChunk),
            'Error during intent analysis')
    }
    else if(info.menuItemId == menuIdExplain) {
        await runTextOperation(tabId, llmProvider,
            onChunk => llmProvider.explainText(textToBeProcessed, onChunk),
            'Error during explanation')
    }
    else if(info.menuItemId == menuIdSummarize) {
        await runTextOperation(tabId, llmProvider,
            onChunk => llmProvider.summarizeText(textToBeProcessed, onChunk),
            'Error during summarization')
    }
    else if([menuIdRephraseStandard, menuIdRephraseFluid, menuIdRephraseCreative, menuIdRephraseSimple,
            menuIdRephraseFormal, menuIdRephraseAcademic, menuIdRephraseExpanded, menuIdRephraseShortened,
            menuIdRephrasePolite].includes(info.menuItemId as string)) {
        // Extracts the tone of voice from the menuItemId by taking a substring
        // starting from the 10th character.
        // The value 10 corresponds to the length of the string 'aiRephrase',
        // allowing the code to retrieve the portion of the menuItemId that
        // follows 'aiRephrase'.
        const toneOfVoice = (info.menuItemId as string).substring(10).toLowerCase()

        await runTextOperation(tabId, llmProvider,
            onChunk => llmProvider.rephraseText(textToBeProcessed, toneOfVoice, onChunk),
            'Error during rephrasing')
    }
    else if([menuIdSuggestReplyStandard, menuIdSuggestReplyFluid, menuIdSuggestReplyCreative, menuIdSuggestReplySimple,
            menuIdSuggestReplyFormal, menuIdSuggestReplyAcademic, menuIdSuggestReplyExpanded, menuIdSuggestReplyShortened,
            menuIdSuggestReplyPolite].includes(info.menuItemId as string)) {
        // Extracts the tone of voice from the menuItemId by taking a substring
        // starting from the 14th character.
        // The value 14 corresponds to the length of the string 'aiSuggestReply',
        // allowing the code to retrieve the portion of the menuItemId that
        // follows 'aiRephrase'.
        const toneOfVoice = (info.menuItemId as string).substring(14).toLowerCase()

        await runTextOperation(tabId, llmProvider,
            onChunk => llmProvider.suggestReplyFromText(textToBeProcessed, toneOfVoice, onChunk),
            'Error during reply generation')
    }
    else if(info.menuItemId == menuIdSummarizeAndText2Speech) {
        try {
            const textSummarized = await keepAlive(llmProvider.summarizeText(textToBeProcessed))
            const blob = await keepAlive(llmProvider.getSpeechFromText(textSummarized))

            sendMessageToTab(tabId, {type: 'addAudio', content: blob})
        } catch (error) {
            sendMessageToTab(tabId, {type: 'showError', content: getLocalizedErrorMessage(error)})
            logMessage(`Error during summarization and text-to-speech: ${error.message}`, 'error')
        }
    }
    else if(info.menuItemId == menuIdText2Speech) {
        keepAlive(llmProvider.getSpeechFromText(textToBeProcessed)).then(blob => {
            sendMessageToTab(tabId, {type: 'addAudio', content: blob})
        }).catch(error => {
            sendMessageToTab(tabId, {type: 'showError', content: getLocalizedErrorMessage(error)})
            logMessage(`Error during text-to-speech conversion: ${error.message}`, 'error')
        })
    }
    else if(info.menuItemId == menuIdTranslate || translationMenuItemIds?.includes(info.menuItemId)) {
        let languageCode = null

        // The language code is retrieved when selected from a menu item that
        // propagates the specific code in its ID.
        const prefix = 'aiTranslateTo_'
        if ((info.menuItemId as string).startsWith(prefix)) {
            languageCode = (info.menuItemId as string).slice(prefix.length)
        }

        await runTextOperation(tabId, llmProvider,
            onChunk => llmProvider.translateText(textToBeProcessed, languageCode, onChunk),
            'Error during translation')
    }
    else if(info.menuItemId == menuIdTranslateAndSummarize) {
        // Only the summary is streamed: the translation is an intermediate
        // step, whose whole text is the input of the operation that follows.
        await runTextOperation(tabId, llmProvider,
            async onChunk => llmProvider.summarizeText(await llmProvider.translateText(textToBeProcessed), onChunk),
            'Error during translation and summarization')
    }
    else if(info.menuItemId == menuIdTranslateAndText2Speech) {
        try {
            const textTranslated = await keepAlive(llmProvider.translateText(textToBeProcessed))
            const blob = await keepAlive(llmProvider.getSpeechFromText(textTranslated))

            sendMessageToTab(tabId, {type: 'addAudio', content: blob})
        } catch (error) {
            sendMessageToTab(tabId, {type: 'showError', content: getLocalizedErrorMessage(error)})
            logMessage(`Error during translation and text2Speech: ${error.message}`, 'error')
        }
    }
    else if(info.menuItemId == menuIdModerate) {
        keepAlive(llmProvider.moderateText(textToBeProcessed)).then(moderatedResponse => {
            sendMessageToTab(tabId, {type: 'addChart', content: moderatedResponse})
        }).catch(error => {
            sendMessageToTab(tabId, {type: 'showError', content: getLocalizedErrorMessage(error)})
            logMessage(`Error during moderation: ${error.message}`, 'error')
        })
    }
    else if(info.menuItemId == menuIdCheckErrors) {
        await runTextOperation(tabId, llmProvider,
            onChunk => llmProvider.checkTextForErrors(textToBeProcessed, onChunk),
            'Error during error checking')
    }
    else if(info.menuItemId == menuIdSuggestImprovements) {
        await runTextOperation(tabId, llmProvider,
            onChunk => llmProvider.suggestImprovementsForText(textToBeProcessed, onChunk),
            'Error while improving the text')
    }
    // Fallback for unrecognized menu items. The 'aiOptions' entry is excluded
    // because it is already handled in the actions that only open UI panels.
    else if (!['aiOptions'].includes(info.menuItemId as string)) {
        sendMessageToTab(tabId, {type: 'showError', content: `Invalid menu item selected: ${info.menuItemId}`})
        logMessage(`Invalid menu item selected: ${info.menuItemId}`, 'error')
    }
})

// Listens for the message signaling.
browser.runtime.onMessage.addListener(async (message, sender) => {
    // Settings saved by the user: the interface is realigned immediately, without
    // restarting the add-on. For example, choosing a model that supports text to
    // speech enables the related menu entries, which are disabled again as soon as
    // a model without that capability is selected.
    if (message.type === 'optionsChanged') {
        await menusReady
        updateMenuVisibility()
        updateMenuWithUserTranslationPreferences()
    }

    // Custom prompt typed by the user in the promptDisplay panel: it is applied to
    // the content of the email currently displayed or being composed.
    if (message.action === 'sendUserPromptToBackground') {
        // Capture the originating tab ID so that the response is always sent back
        // to the tab where the request was initiated, even if the user switches
        // tabs while the LLM is processing.
        const tabId = sender.tab.id

        const configs = await getConfigs()
        const llmProvider = ProviderFactory.getInstance(configs)

        sendMessageToTab(tabId, { type: 'thinking', content: messenger.i18n.getMessage('thinking') })

        const currentMessageContent = await getCurrentMessageContent(tabId)

        if(currentMessageContent == null) {
            sendMessageToTab(tabId, {type: 'showError', content: messenger.i18n.getMessage('errorTextNotFound')})
        }
        else {
            await runTextOperation(tabId, llmProvider,
                onChunk => llmProvider.applyCustomPrompt(message.data.userPrompt, currentMessageContent, onChunk),
                'Error during the custom prompt')
        }
    }

    // Refinement requested from the outputDisplay panel: the prompt is applied to
    // the previous AI response, carried by the message itself, and not to the email.
    if (message.type === 'refineLastResponse') {
        const tabId = sender.tab.id

        const configs = await getConfigs()
        const llmProvider = ProviderFactory.getInstance(configs)

        sendMessageToTab(tabId, { type: 'thinking', content: messenger.i18n.getMessage('thinking') })

        await runTextOperation(tabId, llmProvider,
            onChunk => llmProvider.applyCustomPrompt(message.refinementPrompt, message.lastResponse, onChunk),
            'Error during refinement')
    }

    // Stop button pressed in the outputDisplay panel while an answer was being
    // generated: the request of that tab is interrupted, keeping the text
    // received so far. Closing the panel interrupts it in the same way, but
    // asks for the output to be discarded, so that nothing brings the panel
    // back on screen.
    if (message.type === 'stopGeneration') {
        const pendingRequest = pendingRequests.get(sender.tab.id)

        if (pendingRequest) {
            // The flag is raised before aborting, so that the rejection caused
            // by the abort is recognized as a user request and not reported as
            // a failure.
            pendingRequest.isStoppedByUser = true
            pendingRequest.isDiscarded = message.discardOutput === true
            pendingRequest.provider.abort()
        }
    }
})

/**
 * Files injected when a message is displayed or composed.
 *
 * The CSS only styles the outer containers living in the page DOM: the panels
 * themselves are inside a shadow DOM and carry their stylesheet bundled in the
 * script.
 */
const contentScriptFiles = {
    js: ['/outputDisplay/outputDisplay.js', '/promptDisplay/promptDisplay.js'],
    css: ['/outputDisplay/outputDisplay.css', '/promptDisplay/promptDisplay.css']
}

/**
 * Registers the content scripts through the scripting APIs.
 *
 * The registration may survive the suspension of the background page, and
 * registering an ID that already exists makes the whole call fail: the scripts
 * are therefore registered only when missing.
 *
 * For more information check the docs at:
 * https://webextension-api.thunderbird.net/en/esr-mv3/scripting.messageDisplay.html
 * https://webextension-api.thunderbird.net/en/esr-mv3/scripting.compose.html
 */
async function registerContentScripts(): Promise<void> {
    // @types/thunderbird-webext-browser does not declare messenger.scripting.
    const scripting = (messenger as any).scripting

    for (const [api, id] of [[scripting.messageDisplay, 'amsMessageDisplay'], [scripting.compose, 'amsCompose']]) {
        if ((await api.getRegisteredScripts()).length === 0) {
            await api.registerScripts([{ id, ...contentScriptFiles }])
        }
    }
}

registerContentScripts().catch((error: Error) => {
    logMessage(`Error registering the content scripts: ${error.message}`, 'error')
})

// The function manages the visibility of menu options based on the user-selected
// LLM.
async function updateMenuVisibility(): Promise<void> {
    const configs = await getConfigs()
    const llmProvider = ProviderFactory.getInstance(configs)

    // canAnalyzeTextIntent -->
    messenger.menus.update(menuIdAnalyzeIntent, {
        enabled: llmProvider.canAnalyzeTextIntent()
    })
    // <-- canAnalyzeTextIntent

    // canApplyCustomPrompt -->
    messenger.menus.update(menuIdCustomPrompt, {
        enabled: llmProvider.canApplyCustomPrompt()
    })
    // <-- canApplyCustomPrompt

    // canExplainText -->
    messenger.menus.update(menuIdExplain, {
        enabled: llmProvider.canExplainText()
    })
    // <-- canExplainText

    // canModerateText -->
    messenger.menus.update(menuIdModerate, {
        enabled: llmProvider.canModerateText()
    })
    // <-- canModerateText

    // canCheckTextForErrors -->
    messenger.menus.update(menuIdCheckErrors, {
        enabled: llmProvider.canCheckTextForErrors()
    })
    // <-- canCheckTextForErrors

    // canRephraseText -->
    messenger.menus.update(subMenuIdRephrase, {
        enabled: llmProvider.canRephraseText()
    })
    // <-- canRephraseText

    // canSpeechFromText -->
    messenger.menus.update(menuIdText2Speech, {
        enabled: llmProvider.canSpeechFromText()
    })

    messenger.menus.update(menuIdSummarizeAndText2Speech, {
        enabled: llmProvider.canSpeechFromText()
    })

    messenger.menus.update(menuIdTranslateAndText2Speech, {
        enabled: llmProvider.canSpeechFromText()
    })
    // <-- canSpeechFromText

    // canSuggestImprovementsForText -->
    messenger.menus.update(menuIdSuggestImprovements, {
        enabled: llmProvider.canSuggestImprovementsForText()
    })
    // <-- canSuggestImprovementsForText

    // canSuggestReply -->
    messenger.menus.update(subMenuIdSuggestReply, {
        enabled: llmProvider.canSuggestReply()
    })
    // <-- canSuggestReply

    // canSummarizeText -->
    messenger.menus.update(menuIdSummarize, {
        enabled: llmProvider.canSummarizeText()
    })

    messenger.menus.update(subMenuIdSummarize, {
        enabled: llmProvider.canSummarizeText()
    })
    // <-- canSummarizeText

    // canTranslateText -->
    messenger.menus.update(menuIdTranslate, {
        enabled: llmProvider.canTranslateText()
    })

    messenger.menus.update(subMenuIdTranslateAnd, {
        enabled: llmProvider.canTranslateText()
    })
    // <-- canTranslateText
}

// Updates the menu based on the user's preferred languages.
// This function retrieves the user's language preferences and dynamically
// updates the menu options accordingly.
async function updateMenuWithUserTranslationPreferences(): Promise<void> {
    const mainUserLanguageCode = await getConfig('mainUserLanguageCode')
    const translationLanguageCodes = await getConfig('translationLanguageCodes')

    // Removal of old menu items, necessary to ensure consistency of values
    // in case the user updates their language settings.
    translationMenuItemIds?.forEach((menuItemId: (number | string)) => {
        messenger.menus.remove(menuItemId)
    })

    // Inhibition of visibility for the separator between general translation
    // menu items and those specific to multiple languages.
    messenger.menus.update(menuIdTranslateSeparator, {
        visible: false
    })

    if(translationLanguageCodes?.length > 0) {
        translationMenuItemIds = []

        // Enabling the visibility of the separator between general translation
        // menu items and those specific to multiple languages.
        messenger.menus.update(menuIdTranslateSeparator, {
            visible: true
        })

        translationLanguageCodes.forEach((languageCode: string) => {
            const languageName = getLanguageNameFromCode(languageCode, mainUserLanguageCode)

            if(languageName !== undefined) {
                // The language code is embedded directly into the menu item ID to uniquely
                // identify the translation target (e.g., "aiTranslateTo_it" for Italian).
                // This allows easy lookup or removal of specific language-related menu items.
                const menuId = `aiTranslateTo_${languageCode}`

                const menuItemId = messenger.menus.create({
                    id: menuId,
                    title: browser.i18n.getMessage('mailTranslateTo', languageName),
                    parentId: subMenuIdTranslateAnd,
                    contexts: [
                        'message_display_action_menu',
                        'selection'
                    ]
                })

                translationMenuItemIds.push(menuItemId)
            }
        })
    }
}

/**
 * Keeps the background script running until the given operation is settled.
 *
 * Thunderbird suspends the background after 30 seconds without extension API
 * calls, and neither a pending fetch nor tabs.sendMessage() counts as activity:
 * a slower answer, as those of the reasoning models, would be lost without any
 * error. The periodic API call has the only purpose of restarting that timer.
 *
 * @param operation - The operation in progress.
 *
 * @returns The same outcome of the operation, be it a result or an error.
 */
async function keepAlive<T>(operation: Promise<T>): Promise<T> {
    const intervalId = setInterval(() => browser.runtime.getPlatformInfo(), KEEP_ALIVE_INTERVAL)

    try {
        return await operation
    } finally {
        clearInterval(intervalId)
    }
}

/**
 * Runs an LLM operation producing text, forwarding the answer to the tab as it
 * is generated and keeping the handle used to interrupt it.
 *
 * The fragments are accumulated and sent every STREAM_FLUSH_INTERVAL, so that
 * the panel is updated often enough to look responsive without one message per
 * token. When the provider does not stream, either because the setting is off
 * or because the operation does not support it, the whole text simply arrives
 * as a single chunk.
 *
 * An interruption requested by the user is not an error: the generation is
 * closed as if it were complete and the text received so far stays on screen,
 * unless the panel has been closed, in which case nothing else is sent to the
 * tab.
 *
 * @param tabId - The tab where the request was initiated.
 * @param provider - The provider running the operation, whose `abort()` backs
 *        the stop button.
 * @param operation - The operation to run, receiving the callback to which the
 *        generated text has to be handed over.
 * @param errorContext - Prefix of the message written to the log on failure.
 */
async function runTextOperation(tabId: number, provider: GenericProvider,
        operation: (onChunk: StreamCallback) => Promise<string>, errorContext: string): Promise<void> {
    const pendingRequest = { provider: provider, isStoppedByUser: false, isDiscarded: false }
    pendingRequests.set(tabId, pendingRequest)

    let buffer = ''
    let hasStarted = false
    let flushTimeoutId: ReturnType<typeof setTimeout> | null = null

    // Single gate for everything this request sends to the panel: once the user
    // has closed it, no message must reach the tab, because the panel would be
    // rebuilt just to display an answer that is no longer wanted.
    const send = (message: object) => {
        if (!pendingRequest.isDiscarded) {
            sendMessageToTab(tabId, message)
        }
    }

    const flush = () => {
        flushTimeoutId = null

        if (!buffer) {
            return
        }

        // The panel is told the generation has begun only when there is
        // something to show, which is also when the stop button appears.
        if (!hasStarted) {
            hasStarted = true
            send({ type: 'streamStart' })
        }

        send({ type: 'addTextChunk', content: buffer })
        buffer = ''
    }

    try {
        const fullText = await keepAlive(operation(chunk => {
            buffer += chunk

            if (flushTimeoutId === null) {
                flushTimeoutId = setTimeout(flush, STREAM_FLUSH_INTERVAL)
            }
        }))

        if (flushTimeoutId !== null) {
            clearTimeout(flushTimeoutId)
            flushTimeoutId = null
        }

        // Without streaming nothing has been shown yet, so the whole text is
        // sent at once: it also covers the answers arriving as a single chunk.
        if (!hasStarted && !buffer) {
            send({ type: 'addText', content: fullText })
            return
        }

        flush()
        send({ type: 'endText' })
    } catch (error) {
        if (flushTimeoutId !== null) {
            clearTimeout(flushTimeoutId)
        }

        if (pendingRequest.isStoppedByUser) {
            // Everything received before the stop is kept, so the partial
            // answer can still be copied or refined.
            flush()
            send({ type: 'endText' })
            return
        }

        send({ type: 'showError', content: getLocalizedErrorMessage(error) })
        logMessage(`${errorContext}: ${error.message}`, 'error')
    } finally {
        // A newer request may have taken the slot in the meantime, and it must
        // not be dropped by the one that is ending now.
        if (pendingRequests.get(tabId) === pendingRequest) {
            pendingRequests.delete(tabId)
        }
    }
}

/**
 * Returns a user-facing, localized error message for a given error.
 *
 * If the error is an AbortError (raised when a fetch request exceeds the
 * configured timeout), a localized timeout message is returned instead of
 * the browser's generic, non-localized default.
 * For all other errors the original message is returned unchanged.
 *
 * @param error - The caught error object.
 * @returns The localized error message string.
 */
function getLocalizedErrorMessage(error: any): string {
    if (error?.name === 'AbortError') {
        return messenger.i18n.getMessage('errorServiceTimeout')
    }

    return error.message
}