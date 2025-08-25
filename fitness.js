document.addEventListener('DOMContentLoaded', () => {
    // STATE & STORAGE
    let fit = JSON.parse(localStorage.getItem('fit_app')) || { workouts: [], goals: { weeklyMinutes: 150, weeklySessions: 4 } }; // [cite: 46]
    const loadUserInput = () => {
        const savedWorkout = JSON.parse(localStorage.getItem('current_workout'));
        if (savedWorkout) {
            workoutDate.value = savedWorkout.date;
            document.getElementById('workout-type').value = savedWorkout.type;
            document.getElementById('workout-duration').value = savedWorkout.durationMin;
            document.getElementById('workout-distance').value = savedWorkout.distanceKm || '';
            document.getElementById('workout-calories').value = savedWorkout.calories || '';
            document.getElementById('workout-notes').value = savedWorkout.notes || '';
        }
    };
    const saveFit = () => {
        console.log("Saving fit_app to localStorage:", fit); // Added log for debugging
        localStorage.setItem('fit_app', JSON.stringify(fit));
    }; // [cite: 46]

    let currentFilters = { type: 'all', from: null, to: null, q: '' };

    // DOM ELEMENTS (omitted for brevity, same as original)
    const addWorkoutForm = document.getElementById('add-workout-form');
    const workoutDate = document.getElementById('workout-date');
    const workoutsTableBody = document.querySelector('#workouts-table tbody');
    const weeklyMinutesEl = document.getElementById('weekly-minutes');
    const weeklySessionsEl = document.getElementById('weekly-sessions');
    const streakEl = document.getElementById('streak');
    const filterFrom = document.getElementById('filter-from');
    const filterTo = document.getElementById('filter-to');
    const filterType = document.getElementById('filter-type');
    const filterQuery = document.getElementById('filter-query');

    // CORE LOGIC FUNCTIONS
    const iso = x => x.toISOString().slice(0, 10);

    function filteredWorkouts() { // [cite: 49]
        return fit.workouts
            .filter(w => {
                if (currentFilters.type !== 'all' && w.type !== currentFilters.type) return false;
                if (currentFilters.from && w.date < currentFilters.from) return false;
                if (currentFilters.to && w.date > currentFilters.to) return false;
                if (currentFilters.q && !w.notes?.toLowerCase().includes(currentFilters.q.toLowerCase())) return false;
                return true;
            })
            .sort((a, b) => b.date.localeCompare(a.date));
    }

    function weekRange(d = new Date()) { // [cite: 51]
        const dt = new Date(d);
        const day = (dt.getDay() + 6) % 7; // Monday=0
        const monday = new Date(dt);
        monday.setDate(dt.getDate() - day);
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        return { from: iso(monday), to: iso(sunday) };
    }

    function weeklyStats() { // [cite: 54]
        const { from, to } = weekRange();
        const ws = fit.workouts.filter(w => w.date >= from && w.date <= to);
        const minutes = ws.reduce((a, w) => a + (w.durationMin || 0), 0);
        const sessions = ws.length;
        return { minutes, sessions };
    }

    function streakDays() { // [cite: 56]
        const days = new Set(fit.workouts.map(w => w.date));
        let streak = 0;
        let d = new Date();
        while (true) {
            if (days.has(iso(d))) {
                streak++;
                d.setDate(d.getDate() - 1);
            } else {
                break;
            }
        }
        return streak;
    }

    // RENDER FUNCTIONS
    function renderWorkouts() {
        workoutsTableBody.innerHTML = '';
        filteredWorkouts().forEach(w => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${w.date}</td>
                <td>${w.type}</td>
                <td>${w.durationMin} min</td>
                <td>${w.distanceKm != null ? w.distanceKm + ' km' : 'N/A'}</td>
                <td>${w.notes || ''}</td>
                <td><button class="delete-workout" data-id="${w.id}" title="Delete workout">🗑️</button></td>
                <td><button class="edit-workout" data-id="${w.id}" title="Edit workout">✏️</button></td>
            `;
            workoutsTableBody.appendChild(tr);
        });
    }

    function renderStats() {
        const stats = weeklyStats();
        weeklyMinutesEl.textContent = `${stats.minutes}`;
        weeklySessionsEl.textContent = `${stats.sessions}`;
        streakEl.textContent = `${streakDays()} days`;
    }

    function renderChart() { // [cite: 59]
        const c = document.getElementById('chart');
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, c.width, c.height);

        const labels = [], values = [];
        const d = new Date();
        for (let i = 6; i >= 0; i--) {
            const t = new Date(d);
            t.setDate(d.getDate() - i);
            const currentIso = iso(t);
            labels.push(currentIso.slice(5));
            const total = fit.workouts
                .filter(w => w.date === currentIso)
                .reduce((a, w) => a + w.durationMin, 0);
            values.push(total);
        }

        const pad = 30, chartW = c.width - pad * 2, chartH = c.height - pad * 2;
        const max = Math.max(60, ...values);

        // Add grid lines for better readability
        ctx.strokeStyle = '#e0e0e0';
        ctx.beginPath();
        for (let i = 0; i <= max; i += 10) {
            const y = pad + chartH - (i / max) * chartH;
            ctx.moveTo(pad, y);
            ctx.lineTo(chartW + pad, y);
        }
        ctx.stroke();

        // Bars
        const barW = chartW / values.length * 0.6;
        values.forEach((v, i) => {
            const x = pad + (i + 0.2) * (chartW / values.length);
            const barH = (v / max) * chartH;
            const y = pad + chartH - barH;
            ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--primary-color');
            ctx.fillRect(x, y, barW, barH);
            ctx.fillStyle = '#333';
            ctx.textAlign = 'center';
            ctx.fillText(labels[i], x + barW / 2, pad + chartH + 15);
        });
    }

    // EVENT HANDLERS
    addWorkoutForm.addEventListener('submit', e => {
        e.preventDefault();
        const newWorkout = {
            id: `w${Date.now()}`,
            date: workoutDate.value,
            type: document.getElementById('workout-type').value,
            durationMin: +document.getElementById('workout-duration').value,
            distanceKm: +document.getElementById('workout-distance').value || null,
            calories: +document.getElementById('workout-calories').value || null,
            notes: document.getElementById('workout-notes').value.trim()
        };
        const editingId = addWorkoutForm.dataset.editingId;
        if (editingId) {
            // Update existing workout
            const workoutIndex = fit.workouts.findIndex(w => w.id === editingId);
            fit.workouts[workoutIndex] = {
                id: editingId,
                date: workoutDate.value,
                type: document.getElementById('workout-type').value,
                durationMin: +document.getElementById('workout-duration').value,
                distanceKm: +document.getElementById('workout-distance').value || null,
                calories: +document.getElementById('workout-calories').value || null,
                notes: document.getElementById('workout-notes').value.trim()
            };
            delete addWorkoutForm.dataset.editingId; // Clear editing ID
        } else {
            // Add new workout
            fit.workouts.push(newWorkout);
        }
        saveFit();
        addWorkoutForm.reset();
        workoutDate.value = iso(new Date());
        const submitButton = addWorkoutForm.querySelector('button[type="submit"]');
        submitButton.textContent = 'Add Workout'; // Reset button text
        updateUI();
    });

    workoutsTableBody.addEventListener('click', e => {
        const deleteButton = e.target.closest('.delete-workout');
        if (deleteButton) {
            const workoutId = deleteButton.dataset.id;
            fit.workouts = fit.workouts.filter(w => w.id !== workoutId);
            saveFit();
            updateUI();
        }
        
        const editButton = e.target.closest('.edit-workout');
        if (editButton) {
            const workoutId = editButton.dataset.id;
            const workoutToEdit = fit.workouts.find(w => w.id === workoutId);
            // Populate the form with the workout data
            workoutDate.value = workoutToEdit.date;
            document.getElementById('workout-type').value = workoutToEdit.type;
            document.getElementById('workout-duration').value = workoutToEdit.durationMin;
            document.getElementById('workout-distance').value = workoutToEdit.distanceKm || '';
            document.getElementById('workout-calories').value = workoutToEdit.calories || '';
            document.getElementById('workout-notes').value = workoutToEdit.notes || '';
            
            // Store the workout ID being edited in a data attribute
            addWorkoutForm.dataset.editingId = workoutId;
            
            // Change the submit button text to indicate editing
            const submitButton = addWorkoutForm.querySelector('button[type="submit"]');
            submitButton.textContent = 'Update Workout';
        }
    });

    [filterFrom, filterTo, filterType, filterQuery].forEach(el => {
        const eventType = el.tagName === 'INPUT' ? 'input' : 'change';
        el.addEventListener(eventType, () => {
            currentFilters.from = filterFrom.value || null;
            currentFilters.to = filterTo.value || null;
            currentFilters.type = filterType.value;
            currentFilters.q = filterQuery.value.trim().toLowerCase();
            renderWorkouts();
        });
    });

    // INITIALIZATION
    function updateUI() {
        renderWorkouts();
        renderStats();
        renderChart();
    }

    function init() {
        workoutDate.value = iso(new Date());
        updateUI();
    }

    init();
});