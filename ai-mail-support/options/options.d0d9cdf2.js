class e extends HTMLElement{getProvider;voice="";lastVoicesRequest;isPreviewOutdated=!1;modelSelect;voiceSelect;speedInput;audio;connectedCallback(){let e=Array.from(this.querySelectorAll("option"));this.innerHTML=`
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
        `,this.modelSelect=this.querySelector(`#${this.id}Model`),this.voiceSelect=this.querySelector(`#${this.id}Voice`),this.speedInput=this.querySelector(`#${this.id}Speed`),this.audio=this.querySelector("audio"),this.modelSelect.append(...e),this.querySelector(".model").style.display=e.length>1?"":"none",this.addEventListener("input",()=>this.resetPreview()),this.modelSelect.addEventListener("change",()=>this.loadVoices()),this.voiceSelect.addEventListener("change",()=>this.voice=this.voiceSelect.value),this.speedInput.addEventListener("input",()=>this.updateSpeed()),this.querySelector("button").addEventListener("click",()=>this.playPreview())}get value(){return{model:this.modelSelect.value,voice:this.voice,speed:Number.parseFloat(this.speedInput.value)}}set value(e){e?.model&&(this.modelSelect.value=e.model),-1===this.modelSelect.selectedIndex&&(this.modelSelect.selectedIndex=0),this.voice=e?.voice||"",this.speedInput.value=(e?.speed||1).toString(),this.updateSpeed()}async loadVoices(){let e=this.querySelector(".voice-error"),t=this.getProvider().getSpeechVoices(this.modelSelect.value);this.lastVoicesRequest=t;try{let i=await t;if(this.lastVoicesRequest!==t)return;e.textContent="",this.voiceSelect.replaceChildren(...i.map(e=>new Option(e.name,e.id))),i.length>0&&(this.voiceSelect.value=this.voice||(i.find(e=>e.isUserLanguage)??i[0]).id,this.voice=this.voiceSelect.value)}catch(i){this.lastVoicesRequest===t&&(e.textContent=i.message)}}updateSpeed(){let{speed:e}=this.value;this.querySelector(`label[for=${this.id}Speed] span`).innerText=e.toFixed(2),this.audio.defaultPlaybackRate=this.audio.playbackRate=e}resetPreview(){this.isPreviewOutdated=!0,this.audio.pause(),this.querySelector(".player").hidden=!0,this.querySelector(".preview-error").textContent=""}async playPreview(){let e=this.querySelector("button"),t=this.querySelector(".preview-error");e.disabled=!0,this.resetPreview(),this.isPreviewOutdated=!1;try{let e=await this.getProvider().getSpeechFromText(this.querySelector("textarea").value);if(this.isPreviewOutdated)return;URL.revokeObjectURL(this.audio.src),this.audio.src=URL.createObjectURL(e),this.querySelector(".player").hidden=!1}catch(e){t.textContent="AbortError"===e.name?browser.i18n.getMessage("errorServiceTimeout"):e.message}finally{e.disabled=!1}}}customElements.define("text2speech-settings",e);