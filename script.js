document.addEventListener('DOMContentLoaded', () => {
    const apiKeyInput = document.getElementById('api-key');
    const scriptText = document.getElementById('script-text');
    const applyMasterBtn = document.getElementById('apply-master-emotion-btn');
    const masterEmotionSelect = document.getElementById('master-emotion');
    const generateBtn = document.getElementById('generate-btn');
    const btnText = document.querySelector('.btn-text');
    const spinner = document.getElementById('loading-spinner');
    const audioContainer = document.getElementById('audio-container');
    const audioPlayer = document.getElementById('audio-player');
    const creditInfo = document.getElementById('credit-info');
    const creditCount = document.getElementById('credit-count');

    // Voice ID for Adam
    const ADAM_VOICE_ID = 'pNInz6obpgDQGcFmaJgB';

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
        if (apiKey) updateCredits(apiKey);
    });

    // Apply Master Emotion Logic
    applyMasterBtn.addEventListener('click', () => {
        const emotion = masterEmotionSelect.value;
        const text = scriptText.value.trim();

        if (!text) return alert("Please paste some script text first!");
        if (!emotion) return alert("Please select an emotion from the dropdown first!");

        // Remove any existing tags at the very beginning
        const cleanText = text.replace(/^\[.*?\]\s*/, '');
        scriptText.value = emotion + cleanText;

        // Flash textarea to indicate success
        scriptText.style.backgroundColor = 'rgba(99, 102, 241, 0.1)';
        setTimeout(() => scriptText.style.backgroundColor = '', 500);
    });

    // Generate Audio
    generateBtn.addEventListener('click', async () => {
        const apiKey = apiKeyInput.value.trim();
        if (!apiKey) return alert('Please enter your ElevenLabs API Key.');

        const text = scriptText.value.trim();
        if (!text) return alert('Please type or paste a script first.');

        setLoadingState(true);

        try {
            const buffer = await fetchAudioBuffer(text, apiKey);
            const audioBlob = new Blob([buffer], { type: 'audio/mpeg' });
            const audioUrl = URL.createObjectURL(audioBlob);
            audioPlayer.src = audioUrl;
            audioContainer.classList.remove('hidden');
            audioPlayer.play();

            await updateCredits(apiKey);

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
            btnText.textContent = 'Generate Audio';
            spinner.classList.add('hidden');
        }
    }
});
