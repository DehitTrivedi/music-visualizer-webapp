// Audio Visualizer App
class AudioVisualizer {
    constructor() {
        // Canvas setup
        this.canvas = document.getElementById('visualizer');
        this.ctx = this.canvas.getContext('2d');
        this.resizeCanvas();

        // Audio context and nodes
        this.audioContext = null;
        this.analyser = null;
        this.dataArray = null;
        this.bufferLength = null;
        this.source = null;
        this.audioElement = null;
        this.microphone = null;
        this.animationId = null;

        // Settings
        this.currentStyle = 'bars';
        this.currentTheme = 'neon';
        this.sensitivity = 1.5;
        this.smoothing = 0.8;
        this.isPlaying = false;

        // Color themes
        this.themes = {
            neon: {
                colors: ['#00ff88', '#00ccff', '#0088ff', '#8800ff', '#ff00ff'],
                gradient: ['#00ff88', '#00ccff', '#ff00ff']
            },
            pastel: {
                colors: ['#ffb3ba', '#ffdfba', '#ffffba', '#baffc9', '#bae1ff'],
                gradient: ['#ffb3ba', '#bae1ff', '#ffffba']
            },
            sunset: {
                colors: ['#ff6b6b', '#ffa500', '#ff8c00', '#ff1493', '#ff4500'],
                gradient: ['#ff6b6b', '#ffa500', '#ff1493']
            },
            ocean: {
                colors: ['#0066cc', '#0088cc', '#00aacc', '#00cccc', '#00ffcc'],
                gradient: ['#0066cc', '#00cccc', '#00ffcc']
            },
            fire: {
                colors: ['#ff4500', '#ff6347', '#ff7f50', '#ffa500', '#ffd700'],
                gradient: ['#ff4500', '#ffd700', '#ff6347']
            },
            galaxy: {
                colors: ['#4b0082', '#6a0dad', '#8b00ff', '#9370db', '#ff1493'],
                gradient: ['#4b0082', '#8b00ff', '#ff1493']
            }
        };

        // Particle system for particle visualizer
        this.particles = [];

        this.init();
    }

    init() {
        this.setupEventListeners();
        window.addEventListener('resize', () => this.resizeCanvas());
        this.draw(); // Start animation loop
    }

    resizeCanvas() {
        const rect = this.canvas.getBoundingClientRect();
        this.canvas.width = rect.width * window.devicePixelRatio;
        this.canvas.height = rect.height * window.devicePixelRatio;
        this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        this.width = rect.width;
        this.height = rect.height;
    }

    setupEventListeners() {
        // File upload
        document.getElementById('audioFile').addEventListener('change', (e) => this.handleFileUpload(e));

        // Microphone
        document.getElementById('micBtn').addEventListener('click', () => this.handleMicrophone());

        // Stop button
        document.getElementById('stopBtn').addEventListener('click', () => this.stopAudio());

        // Visualizer style buttons
        document.querySelectorAll('.btn-style').forEach(btn => {
            btn.addEventListener('click', (e) => this.changeStyle(e.target.dataset.style, e.target));
        });

        // Theme buttons
        document.querySelectorAll('.btn-theme').forEach(btn => {
            btn.addEventListener('click', (e) => this.changeTheme(e.target.dataset.theme, e.target));
        });

        // Sensitivity slider
        const sensitivitySlider = document.getElementById('sensitivity');
        const sensitivityValue = document.getElementById('sensitivityValue');
        sensitivitySlider.addEventListener('input', (e) => {
            this.sensitivity = parseFloat(e.target.value);
            sensitivityValue.textContent = this.sensitivity.toFixed(1) + 'x';
        });

        // Smoothing slider
        const smoothingSlider = document.getElementById('smoothing');
        const smoothingValue = document.getElementById('smoothingValue');
        smoothingSlider.addEventListener('input', (e) => {
            this.smoothing = parseFloat(e.target.value);
            smoothingValue.textContent = this.smoothing.toFixed(2);
            if (this.analyser) {
                this.analyser.smoothingTimeConstant = this.smoothing;
            }
        });
    }

    async initAudioContext() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 2048;
            this.analyser.smoothingTimeConstant = this.smoothing;
            this.bufferLength = this.analyser.frequencyBinCount;
            this.dataArray = new Uint8Array(this.bufferLength);
            this.analyser.connect(this.audioContext.destination);
        }

        if (this.audioContext.state === 'suspended') {
            await this.audioContext.resume();
        }
    }

    async handleFileUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        try {
            await this.initAudioContext();

            // Stop previous audio
            this.stopAudio();

            // Create audio element
            const url = URL.createObjectURL(file);
            this.audioElement = new Audio(url);
            this.audioElement.loop = true;

            // Create source from audio element
            this.source = this.audioContext.createMediaElementSource(this.audioElement);
            this.source.connect(this.analyser);

            // Play audio
            await this.audioElement.play();
            this.isPlaying = true;

            this.updateStatus(`Playing: ${file.name}`);
            document.getElementById('stopBtn').disabled = false;

        } catch (error) {
            console.error('Error handling file upload:', error);
            this.updateStatus('Error loading audio file');
        }
    }

    async handleMicrophone() {
        try {
            await this.initAudioContext();

            // Stop previous audio
            this.stopAudio();

            // Get microphone stream
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.microphone = stream;

            // Create source from microphone
            this.source = this.audioContext.createMediaStreamSource(stream);
            this.source.connect(this.analyser);

            this.isPlaying = true;
            this.updateStatus('Microphone active');
            document.getElementById('stopBtn').disabled = false;

        } catch (error) {
            console.error('Error accessing microphone:', error);
            this.updateStatus('Microphone access denied');
        }
    }

    stopAudio() {
        // Stop audio element
        if (this.audioElement) {
            this.audioElement.pause();
            this.audioElement = null;
        }

        // Stop microphone
        if (this.microphone) {
            this.microphone.getTracks().forEach(track => track.stop());
            this.microphone = null;
        }

        // Disconnect source
        if (this.source) {
            this.source.disconnect();
            this.source = null;
        }

        this.isPlaying = false;
        this.updateStatus('Choose an audio source to begin');
        document.getElementById('stopBtn').disabled = true;
    }

    changeStyle(style, button) {
        this.currentStyle = style;

        // Update active button
        document.querySelectorAll('.btn-style').forEach(btn => btn.classList.remove('active'));
        button.classList.add('active');

        // Reset particles for particle visualizer
        if (style === 'particles') {
            this.initParticles();
        }
    }

    changeTheme(theme, button) {
        this.currentTheme = theme;

        // Update active button
        document.querySelectorAll('.btn-theme').forEach(btn => btn.classList.remove('active'));
        button.classList.add('active');
    }

    updateStatus(message) {
        document.getElementById('statusText').textContent = message;
    }

    initParticles() {
        this.particles = [];
        for (let i = 0; i < 100; i++) {
            this.particles.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                vx: (Math.random() - 0.5) * 2,
                vy: (Math.random() - 0.5) * 2,
                size: Math.random() * 3 + 1
            });
        }
    }

    getThemeColors() {
        return this.themes[this.currentTheme];
    }

    // Visualizer drawing methods
    draw() {
        this.animationId = requestAnimationFrame(() => this.draw());

        // Clear canvas with fade effect
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        this.ctx.fillRect(0, 0, this.width, this.height);

        if (!this.analyser || !this.isPlaying) {
            this.drawIdleState();
            return;
        }

        // Get audio data
        this.analyser.getByteFrequencyData(this.dataArray);

        // Draw based on current style
        switch (this.currentStyle) {
            case 'bars':
                this.drawBars();
                break;
            case 'circular':
                this.drawCircular();
                break;
            case 'wave':
                this.drawWave();
                break;
            case 'spectrum':
                this.drawSpectrum();
                break;
            case 'particles':
                this.drawParticles();
                break;
        }
    }

    drawIdleState() {
        const theme = this.getThemeColors();
        const time = Date.now() * 0.001;

        // Draw pulsing circle
        const centerX = this.width / 2;
        const centerY = this.height / 2;
        const radius = 50 + Math.sin(time * 2) * 10;

        const gradient = this.ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
        gradient.addColorStop(0, theme.gradient[0] + '80');
        gradient.addColorStop(0.5, theme.gradient[1] + '40');
        gradient.addColorStop(1, theme.gradient[2] + '00');

        this.ctx.fillStyle = gradient;
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        this.ctx.fill();
    }

    drawBars() {
        const theme = this.getThemeColors();
        const barCount = 128;
        const barWidth = this.width / barCount;

        for (let i = 0; i < barCount; i++) {
            const dataIndex = Math.floor(i * (this.bufferLength / barCount));
            const value = this.dataArray[dataIndex];
            const percent = (value / 255) * this.sensitivity;
            const barHeight = this.height * percent;

            // Color based on frequency
            const colorIndex = Math.floor((i / barCount) * theme.colors.length);
            const color = theme.colors[colorIndex];

            // Draw bar with gradient
            const gradient = this.ctx.createLinearGradient(0, this.height, 0, this.height - barHeight);
            gradient.addColorStop(0, color + 'ff');
            gradient.addColorStop(0.5, color + 'cc');
            gradient.addColorStop(1, color + '88');

            this.ctx.fillStyle = gradient;
            this.ctx.fillRect(
                i * barWidth,
                this.height - barHeight,
                barWidth - 2,
                barHeight
            );

            // Add glow effect
            this.ctx.shadowBlur = 10;
            this.ctx.shadowColor = color;
            this.ctx.fillRect(
                i * barWidth,
                this.height - barHeight,
                barWidth - 2,
                barHeight
            );
            this.ctx.shadowBlur = 0;
        }
    }

    drawCircular() {
        const theme = this.getThemeColors();
        const centerX = this.width / 2;
        const centerY = this.height / 2;
        const barCount = 180;
        const angleStep = (Math.PI * 2) / barCount;

        for (let i = 0; i < barCount; i++) {
            const dataIndex = Math.floor(i * (this.bufferLength / barCount));
            const value = this.dataArray[dataIndex];
            const percent = (value / 255) * this.sensitivity;

            const angle = i * angleStep;
            const barLength = 100 + (percent * 150);
            const innerRadius = 60;

            const x1 = centerX + Math.cos(angle) * innerRadius;
            const y1 = centerY + Math.sin(angle) * innerRadius;
            const x2 = centerX + Math.cos(angle) * (innerRadius + barLength);
            const y2 = centerY + Math.sin(angle) * (innerRadius + barLength);

            // Color based on angle
            const colorIndex = Math.floor((i / barCount) * theme.colors.length);
            const color = theme.colors[colorIndex];

            // Draw line
            const gradient = this.ctx.createLinearGradient(x1, y1, x2, y2);
            gradient.addColorStop(0, color + '88');
            gradient.addColorStop(1, color + 'ff');

            this.ctx.strokeStyle = gradient;
            this.ctx.lineWidth = 3;
            this.ctx.shadowBlur = 10;
            this.ctx.shadowColor = color;
            this.ctx.beginPath();
            this.ctx.moveTo(x1, y1);
            this.ctx.lineTo(x2, y2);
            this.ctx.stroke();
            this.ctx.shadowBlur = 0;
        }

        // Draw center circle
        const avgValue = this.dataArray.reduce((a, b) => a + b) / this.bufferLength;
        const centerRadius = 40 + (avgValue / 255) * 30;

        const gradient = this.ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, centerRadius);
        gradient.addColorStop(0, theme.gradient[0] + 'ff');
        gradient.addColorStop(0.5, theme.gradient[1] + 'cc');
        gradient.addColorStop(1, theme.gradient[2] + '00');

        this.ctx.fillStyle = gradient;
        this.ctx.shadowBlur = 20;
        this.ctx.shadowColor = theme.gradient[0];
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, centerRadius, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.shadowBlur = 0;
    }

    drawWave() {
        const theme = this.getThemeColors();

        // Get waveform data
        const waveformData = new Uint8Array(this.analyser.fftSize);
        this.analyser.getByteTimeDomainData(waveformData);

        const sliceWidth = this.width / waveformData.length;

        // Draw multiple waves with different colors
        for (let wave = 0; wave < 3; wave++) {
            const color = theme.gradient[wave];
            const offset = wave * 20;

            this.ctx.beginPath();
            this.ctx.strokeStyle = color;
            this.ctx.lineWidth = 3;
            this.ctx.shadowBlur = 15;
            this.ctx.shadowColor = color;

            let x = 0;
            for (let i = 0; i < waveformData.length; i++) {
                const v = waveformData[i] / 128.0;
                const y = (v * this.height / 2 * this.sensitivity) + offset;

                if (i === 0) {
                    this.ctx.moveTo(x, y);
                } else {
                    this.ctx.lineTo(x, y);
                }

                x += sliceWidth;
            }

            this.ctx.stroke();
            this.ctx.shadowBlur = 0;
        }
    }

    drawSpectrum() {
        const theme = this.getThemeColors();
        const centerX = this.width / 2;
        const centerY = this.height / 2;
        const segments = 6;
        const angleStep = (Math.PI * 2) / segments;

        for (let seg = 0; seg < segments; seg++) {
            const angle = seg * angleStep;

            this.ctx.save();
            this.ctx.translate(centerX, centerY);
            this.ctx.rotate(angle);

            const barCount = 64;
            const barWidth = this.width / 4 / barCount;

            for (let i = 0; i < barCount; i++) {
                const dataIndex = Math.floor(i * (this.bufferLength / barCount));
                const value = this.dataArray[dataIndex];
                const percent = (value / 255) * this.sensitivity;
                const barHeight = percent * 100;

                const colorIndex = Math.floor((i / barCount) * theme.colors.length);
                const color = theme.colors[colorIndex];

                const gradient = this.ctx.createLinearGradient(0, 0, 0, barHeight);
                gradient.addColorStop(0, color + '44');
                gradient.addColorStop(1, color + 'ff');

                this.ctx.fillStyle = gradient;
                this.ctx.shadowBlur = 10;
                this.ctx.shadowColor = color;
                this.ctx.fillRect(i * barWidth, 0, barWidth - 1, barHeight);
                this.ctx.shadowBlur = 0;
            }

            this.ctx.restore();
        }
    }

    drawParticles() {
        const theme = this.getThemeColors();

        if (this.particles.length === 0) {
            this.initParticles();
        }

        // Get average frequency
        const avgFreq = this.dataArray.reduce((a, b) => a + b) / this.bufferLength;
        const intensity = (avgFreq / 255) * this.sensitivity;

        // Update and draw particles
        this.particles.forEach((particle, index) => {
            // Update position based on audio
            particle.x += particle.vx * (1 + intensity);
            particle.y += particle.vy * (1 + intensity);

            // Wrap around screen
            if (particle.x < 0) particle.x = this.width;
            if (particle.x > this.width) particle.x = 0;
            if (particle.y < 0) particle.y = this.height;
            if (particle.y > this.height) particle.y = 0;

            // Color based on frequency
            const dataIndex = Math.floor((index / this.particles.length) * this.bufferLength);
            const value = this.dataArray[dataIndex];
            const colorIndex = Math.floor((value / 255) * theme.colors.length);
            const color = theme.colors[colorIndex] || theme.colors[0];

            // Draw particle with glow
            const size = particle.size * (1 + intensity * 2);

            this.ctx.fillStyle = color;
            this.ctx.shadowBlur = 20;
            this.ctx.shadowColor = color;
            this.ctx.beginPath();
            this.ctx.arc(particle.x, particle.y, size, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.shadowBlur = 0;

            // Connect nearby particles
            this.particles.forEach((otherParticle, otherIndex) => {
                if (otherIndex <= index) return;

                const dx = particle.x - otherParticle.x;
                const dy = particle.y - otherParticle.y;
                const distance = Math.sqrt(dx * dx + dy * dy);

                if (distance < 100) {
                    const opacity = (1 - distance / 100) * 0.5;
                    this.ctx.strokeStyle = color + Math.floor(opacity * 255).toString(16).padStart(2, '0');
                    this.ctx.lineWidth = 1;
                    this.ctx.beginPath();
                    this.ctx.moveTo(particle.x, particle.y);
                    this.ctx.lineTo(otherParticle.x, otherParticle.y);
                    this.ctx.stroke();
                }
            });
        });
    }
}

// Initialize the visualizer when the page loads
window.addEventListener('DOMContentLoaded', () => {
    const visualizer = new AudioVisualizer();
});
