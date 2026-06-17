document.addEventListener('DOMContentLoaded', () => {
    const apiKeyInput = document.getElementById('api-key');
    const scriptText = document.getElementById('script-text');
    const generateBtn = document.getElementById('generate-btn');
    const btnText = document.querySelector('.btn-text');
    const spinner = document.getElementById('loading-spinner');
    const audioContainer = document.getElementById('audio-container');
    const audioPlayer = document.getElementById('audio-player');
    const creditInfo = document.getElementById('credit-info');
    const creditCount = document.getElementById('credit-count');
    const costEstimate = document.getElementById('cost-estimate');
    const costCount = document.getElementById('cost-count');
    const savedEstimateContainer = document.getElementById('saved-estimate-container');
    const savedCount = document.getElementById('saved-count');

    // Voice ID for Adam
    const ADAM_VOICE_ID = 'pNInz6obpgDQGcFmaJgB';

    // Sentence Audio Cache
    const audioCache = {};

    // Helper to split text into sentences
    function splitIntoSentences(text) {
        return text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [];
    }

    // Helper to concatenate ArrayBuffers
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

    // Helper to fetch audio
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
            throw new Error(errorData.detail?.message || `API Error: ${response.status} ${response.statusText}`);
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

    // Automatically calculate cost and savings based on text length and cache
    scriptText.addEventListener('input', () => {
        const fullText = scriptText.value.trim();
        if (fullText.length > 0) {
            const sentences = splitIntoSentences(fullText).map(s => s.trim()).filter(s => s.length > 0);
            
            let totalCost = 0;
            let totalSaved = 0;

            for (const sentence of sentences) {
                if (audioCache[sentence]) {
                    totalSaved += sentence.length;
                } else {
                    totalCost += sentence.length;
                }
            }

            costCount.textContent = totalCost.toLocaleString();
            costEstimate.classList.remove('hidden');

            if (totalSaved > 0) {
                savedCount.textContent = totalSaved.toLocaleString();
                savedEstimateContainer.classList.remove('hidden');
            } else {
                savedEstimateContainer.classList.add('hidden');
            }
        } else {
            costEstimate.classList.add('hidden');
        }
    });

    generateBtn.addEventListener('click', async () => {
        const apiKey = apiKeyInput.value.trim();
        const text = scriptText.value.trim();

        if (!apiKey) {
            alert('Please enter your ElevenLabs API Key.');
            return;
        }

        if (!text) {
            alert('Please enter some text for the script.');
            return;
        }

        // Set UI to loading state
        setLoadingState(true);

        try {
            const sentences = splitIntoSentences(text).map(s => s.trim()).filter(s => s.length > 0);
            const buffersToConcat = [];

            for (let i = 0; i < sentences.length; i++) {
                const sentence = sentences[i];
                btnText.textContent = `Generating ${i + 1}/${sentences.length}...`;
                
                if (audioCache[sentence]) {
                    buffersToConcat.push(audioCache[sentence]);
                } else {
                    const buffer = await fetchAudioBuffer(sentence, apiKey);
                    audioCache[sentence] = buffer;
                    buffersToConcat.push(buffer);
                }
            }

            // Concatenate all chunks
            const finalBuffer = concatenateArrayBuffers(buffersToConcat);
            const audioBlob = new Blob([finalBuffer], { type: 'audio/mpeg' });
            
            // Create a URL for the Blob and set it as the audio source
            const audioUrl = URL.createObjectURL(audioBlob);
            audioPlayer.src = audioUrl;
            
            // Show the audio container
            audioContainer.classList.remove('hidden');
            
            // Auto-play the audio
            audioPlayer.play();
            
            // Fetch and update remaining credits
            await updateCredits(apiKey);

            // Re-trigger input event to update the UI savings counter
            scriptText.dispatchEvent(new Event('input'));

        } catch (error) {
            console.error('Error generating audio:', error);
            alert(`Failed to generate audio: ${error.message}`);
        } finally {
            // Restore UI state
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
            btnText.textContent = 'Generate Audio';
            spinner.classList.add('hidden');
        }
    }
});
