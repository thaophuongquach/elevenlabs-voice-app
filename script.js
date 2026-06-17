document.addEventListener('DOMContentLoaded', () => {
    const apiKeyInput = document.getElementById('api-key');
    const geminiKeyInput = document.getElementById('gemini-key');
    const scriptText = document.getElementById('script-text');
    const enhanceBtn = document.getElementById('enhance-btn');
    const breakdownBtn = document.getElementById('breakdown-btn');
    const sentenceBlocksContainer = document.getElementById('sentence-blocks-container');
    const costEstimate = document.getElementById('cost-estimate');
    const costCount = document.getElementById('cost-count');
    const savedEstimateContainer = document.getElementById('saved-estimate-container');
    const savedCount = document.getElementById('saved-count');
    const generateBtn = document.getElementById('generate-btn');
    const btnText = document.querySelector('.btn-text');
    const spinner = document.getElementById('loading-spinner');
    const audioContainer = document.getElementById('audio-container');
    const audioPlayer = document.getElementById('audio-player');
    const creditInfo = document.getElementById('credit-info');
    const creditCount = document.getElementById('credit-count');

    // Voice ID for Adam
    const ADAM_VOICE_ID = 'pNInz6obpgDQGcFmaJgB';

    // Sentence Audio Cache
    const audioCache = {};

    function splitIntoSentences(text) {
        return text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [];
    }

    function concatenateArrayBuffers(buffers) {
        const totalLength = buffers.reduce((acc, buf) => acc + buf.byteLength, 0);
        const result = new Uint8Array(totalLength);
        let offset = 0;
        for (const buf of buffers) {
            result.set(new Uint8Array(buf), offset);
            offset += buf.byteLength;
        }
        return result.buffer;
    }

    async function fetchAudioBuffer(text, apiKey) {
        const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ADAM_VOICE_ID}`, {
            method: 'POST',
            headers: {
                'Accept': 'audio/mpeg',
                'Content-Type': 'application/json',
                'xi-api-key': apiKey
            },
            body: JSON.stringify({
                text: text,
                model_id: 'eleven_v3',
                voice_settings: {
                    stability: 0.5,
                    similarity_boost: 0.75
                }
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.detail?.message || `API Error: ${response.status}`);
        }

        return await response.arrayBuffer();
    }

    // Automatically check credits when API key is inputted
    apiKeyInput.addEventListener('input', () => {
        const apiKey = apiKeyInput.value.trim();
        if (apiKey.length >= 32) {
            updateCredits(apiKey);
        } else {
            creditInfo.classList.add('hidden');
        }
    });

    apiKeyInput.addEventListener('blur', () => {
        const apiKey = apiKeyInput.value.trim();
        if (apiKey) {
            updateCredits(apiKey);
        }
    });

    // AI Enhance Logic
    enhanceBtn.addEventListener('click', async () => {
        const geminiKey = geminiKeyInput.value.trim();
        const text = scriptText.value.trim();

        if (!text) return alert("Please paste some script text first!");
        if (!geminiKey) return alert("Please enter your free Gemini API Key first to use the Enhance tool! Click the 'Get Free Key' link to get one.");

        enhanceBtn.textContent = '✨ Enhancing...';
        enhanceBtn.disabled = true;

        try {
            const prompt = `Act as a professional voice director. Rewrite and enhance the following script by inserting ElevenLabs V3 emotional tags like [laughs], [sighs], [angry], [whispers], [sad], [excited] where appropriate to make it sound incredibly natural and expressive. You may add minor conversational filler words if it improves the flow. Do NOT change the core meaning of the text. ONLY return the final text, no explanations, no markdown formatting.\n\nScript: ${text}`;

            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }]
                })
            });

            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(err.error?.message || "Failed to fetch from Gemini");
            }

            const data = await response.json();
            const enhancedText = data.candidates?.[0]?.content?.parts?.[0]?.text;

            if (enhancedText) {
                scriptText.value = enhancedText.trim();
                // Flash the textarea green to indicate success
                scriptText.style.backgroundColor = 'rgba(16, 185, 129, 0.1)';
                setTimeout(() => scriptText.style.backgroundColor = '', 1000);
            } else {
                throw new Error("No text returned from Gemini");
            }

        } catch (err) {
            console.error("Enhance error:", err);
            alert(`AI Enhance failed: ${err.message}`);
        } finally {
            enhanceBtn.textContent = '✨ Enhance Script with AI';
            enhanceBtn.disabled = false;
        }
    });

    // Break Down logic
    breakdownBtn.addEventListener('click', () => {
        const fullText = scriptText.value.trim();
        if (!fullText) {
            alert("Please paste some script text first!");
            return;
        }

        const sentences = splitIntoSentences(fullText).map(s => s.trim()).filter(s => s.length > 0);
        sentenceBlocksContainer.innerHTML = ''; // Clear existing blocks

        sentences.forEach((sentence, index) => {
            const block = document.createElement('div');
            block.className = 'sentence-block';
            
            block.innerHTML = `
                <div style="display: flex; justify-content: space-between;">
                    <strong style="color: var(--accent);">Sentence ${index + 1}</strong>
                    <span class="sentence-status" id="status-${index}"></span>
                </div>
                <textarea id="text-${index}">${sentence}</textarea>
                <div class="sentence-actions">
                    <select id="emotion-${index}" class="emotion-select">
                        <option value="">Normal (No Emotion)</option>
                        <option value="[whispers] ">Whispering</option>
                        <option value="[angry] ">Angry</option>
                        <option value="[laughs] ">Laughing</option>
                        <option value="[sad] ">Sad</option>
                        <option value="[excited] ">Excited</option>
                    </select>
                    <button class="secondary-btn play-btn" id="play-${index}">Preview</button>
                </div>
            `;
            sentenceBlocksContainer.appendChild(block);

            const textarea = document.getElementById(`text-${index}`);
            const select = document.getElementById(`emotion-${index}`);
            
            const updateStatus = () => {
                const text = textarea.value.trim();
                const emotion = select.value;
                const fullPrompt = emotion + text;
                const statusSpan = document.getElementById(`status-${index}`);
                
                if (audioCache[fullPrompt]) {
                    statusSpan.textContent = "✓ Cached (0 credits)";
                    statusSpan.className = "sentence-status cached";
                } else {
                    statusSpan.textContent = `Cost: ${fullPrompt.length} credits`;
                    statusSpan.className = "sentence-status";
                }
                updateTotalCost();
            };

            textarea.addEventListener('input', updateStatus);
            select.addEventListener('change', updateStatus);
            
            // Preview Button Logic
            document.getElementById(`play-${index}`).addEventListener('click', async (e) => {
                const apiKey = apiKeyInput.value.trim();
                if (!apiKey) return alert("Please enter your ElevenLabs API Key.");
                
                const btn = e.target;
                btn.textContent = "Loading...";
                btn.disabled = true;

                const text = textarea.value.trim();
                const emotion = select.value;
                const fullPrompt = emotion + text;

                try {
                    let buffer;
                    if (audioCache[fullPrompt]) {
                        buffer = audioCache[fullPrompt];
                    } else {
                        buffer = await fetchAudioBuffer(fullPrompt, apiKey);
                        audioCache[fullPrompt] = buffer;
                        updateStatus(); // Update to cached
                    }
                    
                    const blob = new Blob([buffer], { type: 'audio/mpeg' });
                    const url = URL.createObjectURL(blob);
                    const audio = new Audio(url);
                    audio.play();
                } catch (err) {
                    alert(`Error: ${err.message}`);
                } finally {
                    btn.textContent = "Preview";
                    btn.disabled = false;
                    updateCredits(apiKey);
                }
            });

            // Initialize status
            updateStatus();
        });
        
        costEstimate.classList.remove('hidden');
    });

    function updateTotalCost() {
        let totalCost = 0;
        let totalSaved = 0;
        
        const blocks = document.querySelectorAll('.sentence-block');
        blocks.forEach((block, index) => {
            const textarea = document.getElementById(`text-${index}`);
            if(!textarea) return;

            const text = textarea.value.trim();
            const emotion = document.getElementById(`emotion-${index}`).value;
            const fullPrompt = emotion + text;
            
            if (audioCache[fullPrompt]) {
                totalSaved += fullPrompt.length;
            } else {
                totalCost += fullPrompt.length;
            }
        });

        costCount.textContent = totalCost.toLocaleString();
        
        if (totalSaved > 0) {
            savedCount.textContent = totalSaved.toLocaleString();
            savedEstimateContainer.classList.remove('hidden');
        } else {
            savedEstimateContainer.classList.add('hidden');
        }
    }

    // Generate Final Audio
    generateBtn.addEventListener('click', async () => {
        const apiKey = apiKeyInput.value.trim();
        if (!apiKey) return alert('Please enter your ElevenLabs API Key.');

        const blocks = document.querySelectorAll('.sentence-block');
        if (blocks.length === 0) return alert('Please break down your script into sentences first by clicking the "Break Down into Sentences" button.');

        setLoadingState(true);

        try {
            const buffersToConcat = [];

            for (let i = 0; i < blocks.length; i++) {
                btnText.textContent = `Generating ${i + 1}/${blocks.length}...`;
                
                const text = document.getElementById(`text-${i}`).value.trim();
                const emotion = document.getElementById(`emotion-${i}`).value;
                const fullPrompt = emotion + text;
                
                if (audioCache[fullPrompt]) {
                    buffersToConcat.push(audioCache[fullPrompt]);
                } else {
                    const buffer = await fetchAudioBuffer(fullPrompt, apiKey);
                    audioCache[fullPrompt] = buffer;
                    buffersToConcat.push(buffer);
                    // Update status text on the UI dynamically
                    document.getElementById(`status-${i}`).textContent = "✓ Cached (0 credits)";
                    document.getElementById(`status-${i}`).className = "sentence-status cached";
                }
            }

            const finalBuffer = concatenateArrayBuffers(buffersToConcat);
            const audioBlob = new Blob([finalBuffer], { type: 'audio/mpeg' });
            
            const audioUrl = URL.createObjectURL(audioBlob);
            audioPlayer.src = audioUrl;
            audioContainer.classList.remove('hidden');
            audioPlayer.play();
            
            await updateCredits(apiKey);
            updateTotalCost();

        } catch (error) {
            console.error('Error generating audio:', error);
            alert(`Failed to generate audio: ${error.message}`);
        } finally {
            setLoadingState(false);
        }
    });

    async function updateCredits(apiKey) {
        creditCount.textContent = 'Loading...';
        creditInfo.classList.remove('hidden');
        
        try {
            const response = await fetch('https://api.elevenlabs.io/v1/user', {
                method: 'GET',
                headers: {
                    'Accept': 'application/json',
                    'xi-api-key': apiKey
                }
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.subscription) {
                    const used = data.subscription.character_count;
                    const limit = data.subscription.character_limit;
                    const remaining = Math.max(0, limit - used);
                    
                    creditCount.textContent = remaining.toLocaleString();
                }
            } else {
                creditCount.textContent = 'Invalid Key';
            }
        } catch (err) {
            console.error('Failed to fetch credits:', err);
            creditCount.textContent = 'Error';
        }
    }

    function setLoadingState(isLoading) {
        if (isLoading) {
            generateBtn.disabled = true;
            btnText.textContent = 'Generating...';
            spinner.classList.remove('hidden');
        } else {
            generateBtn.disabled = false;
            btnText.textContent = 'Generate Final Audio Track';
            spinner.classList.add('hidden');
        }
    }
});
