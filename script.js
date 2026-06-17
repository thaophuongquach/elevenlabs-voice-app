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

    // Voice ID for Adam
    const ADAM_VOICE_ID = 'pNInz6obpgDQGcFmaJgB';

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

    // Automatically calculate cost based on text length
    scriptText.addEventListener('input', () => {
        const textLength = scriptText.value.length;
        if (textLength > 0) {
            costCount.textContent = textLength.toLocaleString();
            costEstimate.classList.remove('hidden');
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

            // Convert the response to a Blob (audio file)
            const audioBlob = await response.blob();
            
            // Create a URL for the Blob and set it as the audio source
            const audioUrl = URL.createObjectURL(audioBlob);
            audioPlayer.src = audioUrl;
            
            // Show the audio container
            audioContainer.classList.remove('hidden');
            
            // Auto-play the audio
            audioPlayer.play();
            
            // Fetch and update remaining credits
            await updateCredits(apiKey);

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
