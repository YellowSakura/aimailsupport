// Parcel named pipelines: the imported file is inlined into the bundle.
//
// bundle-text: is imported as a namespace (`import * as css`), which Parcel
// resolves to the string itself: a default import works too, but makes the CSS
// optimizer warn on every build.
declare module 'bundle-text:*' {
    const content: string
    export = content
}

declare module 'data-url:*' {
    const content: string
    export default content
}
