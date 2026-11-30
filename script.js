const WORD_SET_FILES = {
    words1: "./words1.json",
    words2: "./words2.json"
};

const WORD_SET_LABELS = {
    words1: "単語・熟語セット1",
    words2: "単語・熟語セット2(🐝)"
};

const VERB_FORM_KEYS = ["base", "past", "pastParticiple"];
const VERB_FORM_LABELS = {
    base: "原形:",
    past: "過去形:",
    pastParticiple: "過去分詞:"
}

const STAR_STORAGE_KEY = "englishAppStarredWords";

let currentWordSet = "words1";
let starredWords = new Set();
let pendingMode = null;
let currentQuizWord = null;

let words = [];
let currentMode = null;
let sessionWords = [];
let currentIndex = 0;
let score = 0;
let answered = false;
let finished = false;
let flashWords = [];
let flashIndex = 0;
let flashRevealed = false;

const homeScreen = document.getElementById("homeScreen");
const quizScreen = document.getElementById("quizScreen");
const flashScreen = document.getElementById("flashScreen");
const wordCount = document.getElementById("wordCount");
const loadStatus = document.getElementById("loadStatus");
const modeTitle = document.getElementById("modeTitle");
const questionNumber = document.getElementById("questionNumber");
const questionText = document.getElementById("questionText");
const choices = document.getElementById("choices");
const spellingForm = document.getElementById("spellingForm");
const spellingInput = document.getElementById("spellingInput");
const feedback = document.getElementById("feedback");
const nextButton = document.getElementById("nextButton");
const flashCard = document.getElementById("flashCard");
const flashCardLabel = document.getElementById("flashCardLabel");
const flashCardText = document.getElementById("flashCardText");
const flashCardHint = document.getElementById("flashCardHint");
const flashProgress = document.getElementById("flashProgress");
const wordSetSelect = document.getElementById("wordSetSelect");
const starOnlyToggle = document.getElementById("starOnlyToggle");
const quizSetup = document.getElementById("quizSetup");
const quizSetupTitle = document.getElementById("quizSetupTitle");
const questionCountInput = document.getElementById("questionCountInput");
const questionCountHint = document.getElementById("questionCountHint");
const questionCountHint2 = document.getElementById("questionCountHint2");
const startQuizButton = document.getElementById("startQuizButton");
const toggleStarButton = document.getElementById("toggleStarButton");
const flashStarButton = document.getElementById("flashStarButton");

const flashCardDetails = document.getElementById("flashCardDetails");
const verbFormQuiz = document.getElementById("verbFormQuiz");
const verbFormInputs = document.getElementById("verbFormInputs");
const checkVerbFormsButton = document.getElementById("checkVerbFormsButton");

const wordSetControls = document.getElementById("wordSetControls");
const openWordListButton = document.getElementById("openWordListButton");
const closeWordListButton = document.getElementById("closeWordListButton");
const wordListPanel = document.getElementById("wordListPanel");
const wordListCount = document.getElementById("wordListCount");
const wordSearchInput = document.getElementById("wordSearchInput");
const wordListItems = document.getElementById("wordListItems");

let currentWordFilter = "all";

const modeSettings = {
    "ja-en": {
        title: "日本語 → 英語",
        questionKey: "japanese",
        answerKey: "english"
    },
    "en-ja": {
        title: "英語 → 日本語",
        questionKey: "english",
        answerKey: "japanese"
    },
    "spelling": {
        title: "スペル入力",
        questionKey: "japanese",
        answerKey: "english"
    },
    "verb-forms": {
        title: "動詞の変化"
    }
};

function shuffle(array) {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}

function loadStarredWords() {
    try {
        const saved = JSON.parse(
            localStorage.getItem(STAR_STORAGE_KEY) || "[]"
        );

        starredWords = new Set(
            Array.isArray(saved) ? saved : []
        );
    } catch (error) {
        starredWords = new Set();
    }
}

function saveStarredWords() {
    try {
        localStorage.setItem(
            STAR_STORAGE_KEY,
            JSON.stringify([...starredWords])
        );
    } catch (error) {
        console.error("スターを保存できませんでした。", error);
    }
}

function getWordStarId(word) {
    const identity = word.id !== undefined && word.id !== null
        ? `id:${word.id}`
        : `text:${normalizeAnswer(word.english)}|${word.japanese.trim()}`;
    return `${currentWordSet}:${identity}`;
}

function isStarred(word) {
    return starredWords.has(getWordStarId(word));
}

function getStudyWords() {
    if (!starOnlyToggle.checked) {
        return words;
    }
    return words.filter(isStarred);
}

function updateWordCount() {
    const starCount = words.filter(isStarred).length;
    wordCount.textContent =
        `${WORD_SET_LABELS[currentWordSet]}：${words.length}語 / ★ ${starCount}語`;
}

function openWordList() {
    wordSetControls.hidden = true;
    openWordListButton.hidden = true;
    document.getElementById("modeButtons").hidden = true;
    quizSetup.hidden = true;

    wordListPanel.hidden = false;

    wordSearchInput.value = "";
    currentWordFilter = "all";

    document.querySelectorAll("[data-word-filter]").forEach(button => {
        button.classList.toggle(
            "is-active",
            button.dataset.wordFilter === "all"
        );
    });

    renderWordList();
}

function closeWordList() {
    wordListPanel.hidden = true;
    wordSetControls.hidden = false;
    openWordListButton.hidden = false;
    document.getElementById("modeButtons").hidden = false;

    renderWordList();
}

function renderWordList() {
    wordListItems.replaceChildren();
    const searchText = normalizeAnswer(wordSearchInput.value);
    let filteredWords = [...words];
    if (currentWordFilter === "starred") filteredWords = filteredWords.filter(isStarred);
    if (searchText) {
        filteredWords = filteredWords.filter(word =>
            normalizeAnswer(word.english).includes(searchText) ||
            normalizeAnswer(word.japanese).includes(searchText) ||
            String(word.id ?? "").includes(searchText)
        );
    }
    wordListCount.textContent = `${filteredWords.length}語を表示中 / 全${words.length}語 / ★ ${words.filter(isStarred).length}語`;
    if (!filteredWords.length) {
        const emptyMessage = document.createElement("p");
        emptyMessage.className = "word-list-empty";
        emptyMessage.textContent = "該当する単語がありません。";
        wordListItems.appendChild(emptyMessage);
        return;
    }
    filteredWords.forEach(word => {
        const item = document.createElement("article");
        item.className = "word-list-item";
        const information = document.createElement("div");
        information.className = "word-list-information";
        const number = document.createElement("span");
        number.className = "word-list-number";
        number.textContent = `No.${word.id ?? "-"}`;
        const english = document.createElement("strong");
        english.className = "word-list-english";
        english.textContent = word.english;
        const japanese = document.createElement("span");
        japanese.className = "word-list-japanese";
        japanese.textContent = word.japanese;
        information.append(number, english, japanese);
        item.appendChild(information);
        const detailsContent = createStudyDetailsContent(word);
        if (detailsContent) {
            const details = document.createElement("details");
            details.className = "word-list-details";
            const summary = document.createElement("summary");
            summary.textContent = "例文・動詞の変化を見る";
            details.append(summary, detailsContent);
            item.appendChild(details);
        }
        const starButton = document.createElement("button");
        starButton.type = "button";
        starButton.className = "word-list-star";
        renderStarButton(starButton, word);
        starButton.addEventListener("click", () => {
            toggleStar(word, starButton);
            renderWordList();
        });
        item.appendChild(starButton);
        wordListItems.appendChild(item);
    });
}

function renderStarButton(button, word) {
    const starred = isStarred(word);

    button.textContent = starred
        ? "🤩👍 スター済み"
        : "☆ スターをつける";
    button.setAttribute("aria-pressed", String(starred));
    button.classList.toggle("is-starred", starred);
}

function toggleStar(word, button) {
    const id = getWordStarId(word);
    if (starredWords.has(id)) {
        starredWords.delete(id);
    } else {
        starredWords.add(id);
    }
    saveStarredWords();
    renderStarButton(button, word);
    updateWordCount();
}

function normalizeAnswer(value) {
    return String(value).trim().toLocaleLowerCase();
}

function hasCompleteVerbForms(word) {
    return VERB_FORM_KEYS.every(key =>
        typeof word.verbForms?.[key] === "string" &&
        word.verbForms[key].trim() !== ""
    );
}

function getAvailableWordsForMode(mode) {
    const availableWords = getStudyWords();
    return mode === "verb-forms"
        ? availableWords.filter(hasCompleteVerbForms)
        : availableWords;
}

function createVerbFormsSection(word) {
    if (!hasCompleteVerbForms(word)) return null;
    const section = document.createElement("section");
    section.className = "study-detail-section";
    const heading = document.createElement("h4");
    heading.textContent = "動詞の変化";
    const grid = document.createElement("div");
    grid.className = "verb-form-display";
    VERB_FORM_KEYS.forEach(key => {
        const item = document.createElement("div");
        item.className = "verb-form-display-item";
        const label = document.createElement("span");
        label.className = "verb-form-display-label";
        label.textContent = VERB_FORM_LABELS[key];
        const value = document.createElement("strong");
        value.className = "verb-form-display-value";
        value.textContent = word.verbForms[key];
        item.append(label, value);
        grid.appendChild(item);
    });
    section.append(heading, grid);
    return section;
}

function createExamplesSection(word, language = "both") {
    if (!Array.isArray(word.examples)) return null;
    const section = document.createElement("section");
    section.className = "study-detail-section";
    const heading = document.createElement("h4");
    heading.textContent = "例文";
    section.appendChild(heading);
    let count = 0;
    word.examples.forEach(example => {
        if (!example || typeof example !== "object") return;
        const item = document.createElement("div");
        item.className = "example-item";
        if ((language === "both" || language === "english") && typeof example.english === "string" && example.english.trim()) {
            const english = document.createElement("p");
            english.className = "example-english";
            english.textContent = example.english;
            item.appendChild(english);
        }
        if ((language === "both" || language === "japanese") && typeof example.japanese === "string" && example.japanese.trim()) {
            const japanese = document.createElement("p");
            japanese.className = "example-japanese";
            japanese.textContent = example.japanese;
            item.appendChild(japanese);
        }
        if (item.childElementCount > 0) {
            section.appendChild(item);
            count++;
        }
    });
    return count > 0 ? section : null;
}

function createStudyDetailsContent(word, exampleLanguage = "both") {
    const content = document.createElement("div");
    content.className = "study-details-content";
    const verbSection = createVerbFormsSection(word);
    const examplesSection = createExamplesSection(word, exampleLanguage);
    if (verbSection) content.appendChild(verbSection);
    if (examplesSection) content.appendChild(examplesSection);
    return content.childElementCount ? content : null;
}
function showScreen(screenName) {
    homeScreen.hidden = screenName !== "home";
    quizScreen.hidden = screenName !== "quiz";
    flashScreen.hidden = screenName !== "flash";
}

async function loadWords() {
    try {
        const fileName = WORD_SET_FILES[currentWordSet];
        const response = await fetch(fileName);

        if (!response.ok) {
            throw new Error("JSONファイルを読み込めませんでした。");
        }

        const data = await response.json();

        if (!Array.isArray(data.words)) {
            throw new Error("words配列が見つかりません。");
        }

        words = data.words.filter(word =>
            typeof word.english === "string" &&
            word.english.trim() !== "" &&
            typeof word.japanese === "string" &&
            word.japanese.trim() !== ""
        );

        if (words.length === 0) {
            throw new Error("単語が登録されていません。");
        }

        updateWordCount();

    } catch (error) {
        console.error(error);

        words = [];
        wordCount.textContent = "読み込みエラー";
    }
}

document.querySelectorAll("[data-mode]").forEach(button => {
    button.addEventListener("click", () => {
        if (!words.length) return;
        const mode = button.dataset.mode;
        const availableWords = getAvailableWordsForMode(mode);
        if (!availableWords.length) {
            loadStatus.textContent = mode === "verb-forms"
                ? "活用形が3つとも入力された単語がありません。JSONに登録してください。"
                : "スター🤩をつけた問題がありません。";
            return;
        }
        if (mode === "flashcard") {
            quizSetup.hidden = true;
            startFlashcards();
            return;
        }
        pendingMode = mode;
        if (availableWords.length >= 10) {
            quizSetupTitle.textContent = `${modeSettings[mode].title}：出題設定`;
            questionCountInput.value = Math.min(10, availableWords.length);
            questionCountHint.textContent = `出題可能な問題数：${availableWords.length}問`;
            questionCountHint2.hidden = true;
            quizSetup.hidden = false;
        } else {
            quizSetup.hidden = true;
            startQuiz(mode, availableWords.length);
        }
    });
});

function startQuiz(mode, questionCount) {
    const availableWords = getAvailableWordsForMode(mode);
    if (!availableWords.length) return;
    const count = Math.min(
        Math.max(1, Number(questionCount) || availableWords.length),
        availableWords.length
    );
    currentMode = mode;
    sessionWords = shuffle(availableWords).slice(0, count);
    currentIndex = 0;
    score = 0;
    answered = false;
    finished = false;
    modeTitle.textContent = modeSettings[mode].title;
    toggleStarButton.hidden = false;
    showScreen("quiz");
    showQuestion();
}

questionCountInput.addEventListener("input", () => {
    const availableWords = getAvailableWordsForMode(pendingMode);
    const count = Number(questionCountInput.value);
    if (count > availableWords.length && count !== 810 && count !== 114514) {
        questionCountHint2.hidden = false;
        questionCountHint2.textContent = "問題数が多すぎます";
    } else if (count === 810) {
        questionCountHint2.hidden = false;
        questionCountHint2.textContent = "問題数が多スギィ";
    } else if (count === 114514) {
        questionCountHint2.hidden = false;
        questionCountHint2.textContent = "ンアー（≧∇≦）問題数が多すぎます！！";
    } else {
        questionCountHint2.hidden = true;
    }
});

startQuizButton.addEventListener("click", () => {
    const availableWords = getAvailableWordsForMode(pendingMode);
    const count = Number(questionCountInput.value);
    if (!Number.isInteger(count) || count < 1 || count > availableWords.length) {
        questionCountHint.textContent = `1〜${availableWords.length}の整数を入力してください。`;
        return;
    }
    if (pendingMode === null) return;
    const selectedMode = pendingMode;
    quizSetup.hidden = true;
    pendingMode = null;
    startQuiz(selectedMode, count);
});

wordSetSelect.addEventListener("change", async () => {
    currentWordSet = wordSetSelect.value;
    quizSetup.hidden = true;
    pendingMode = null;
    await loadWords();
    const availableWords = getStudyWords();
    updateWordCount();
    if (starOnlyToggle.checked) {
        loadStatus.textContent =
            `スター🤩付きの出題対象：${availableWords.length}語`;
    } else {
        loadStatus.textContent =
            "すべての単語・熟語を出題します。";
    }
    if (pendingMode && availableWords.length >= 10) {
        quizSetup.hidden = false;
    }
});

starOnlyToggle.addEventListener("change", () => {
    const count = getStudyWords().length;

    loadStatus.textContent = starOnlyToggle.checked
        ? `スター🤩付きの出題対象：${count}語`
        : "すべての単語・熟語を出題します。";
});

function showQuestion() {
    hideSpellingAlternatives();
    hideSpellingHint();
    verbFormQuiz.hidden = true;
    checkVerbFormsButton.hidden = false;
    verbFormInputs.replaceChildren();
    if (currentIndex >= sessionWords.length) {
        finishQuiz();
        return;
    }
    const word = sessionWords[currentIndex];
    currentQuizWord = word;
    toggleStarButton.hidden = false;
    renderStarButton(toggleStarButton, word);
    answered = false;
    questionNumber.textContent = `${currentIndex + 1} / ${sessionWords.length} 問目`;
    feedback.textContent = "";
    feedback.className = "feedback";
    nextButton.hidden = true;
    nextButton.textContent = "次の問題";
    choices.replaceChildren();
    if (currentMode === "verb-forms") {
        questionText.textContent = word.japanese;
        choices.hidden = true;
        spellingForm.hidden = true;
        showVerbFormQuestion(word);
        return;
    }
    const settings = modeSettings[currentMode];
    questionText.textContent = word[settings.questionKey];
    if (currentMode === "spelling") {
        choices.hidden = true;
        spellingForm.hidden = false;
        spellingInput.value = "";
        spellingInput.disabled = false;
        spellingForm.querySelector("button").disabled = false;
        showSpellingHint(word);
        spellingInput.focus();
    } else {
        spellingForm.hidden = true;
        choices.hidden = false;
        createChoices(word, settings);
    }
}

function showVerbFormQuestion(word) {
    verbFormQuiz.hidden = false;
    const missingKeys = shuffle(VERB_FORM_KEYS).slice(0, Math.random() < 0.5 ? 1 : 2);
    VERB_FORM_KEYS.forEach(key => {
        const cell = document.createElement("div");
        cell.className = "verb-form-cell";
        const label = document.createElement("span");
        label.className = "verb-form-label";
        label.textContent = VERB_FORM_LABELS[key];
        cell.appendChild(label);
        if (missingKeys.includes(key)) {
            const input = document.createElement("input");
            input.type = "text";
            input.className = "verb-form-input";
            input.dataset.verbKey = key;
            input.placeholder = "入力";
            input.autocomplete = "off";
            input.setAttribute("autocorrect", "off");
            input.setAttribute("autocapitalize", "none");
            input.spellcheck = false;
            input.lang = "en";
            input.inputMode = "text";
            cell.appendChild(input);
        } else {
            const value = document.createElement("strong");
            value.className = "verb-form-value";
            value.textContent = word.verbForms[key];
            cell.appendChild(value);
        }
        verbFormInputs.appendChild(cell);
    });
    verbFormInputs.querySelector("input")?.focus();
}

function checkVerbForms() {
    if (answered) return;
    const inputs = [...verbFormInputs.querySelectorAll(".verb-form-input")];
    if (inputs.some(input => !input.value.trim())) {
        feedback.textContent = "空欄をすべて入力してください。";
        feedback.className = "feedback feedback-wrong";
        return;
    }
    const word = sessionWords[currentIndex];
    let correctCount = 0;
    const correctAnswers = [];
    inputs.forEach(input => {
        const key = input.dataset.verbKey;
        const correctAnswer = word.verbForms[key];
        const isCorrect = normalizeAnswer(input.value) === normalizeAnswer(correctAnswer);
        input.disabled = true;
        if (isCorrect) {
            correctCount++;
            input.classList.add("is-correct");
        } else {
            input.classList.add("is-wrong");
            correctAnswers.push(`${VERB_FORM_LABELS[key]}：${correctAnswer}`);
        }
    });
    answered = true;
    if (correctCount === inputs.length) {
        score++;
        feedback.textContent = "正解！";
        feedback.className = "feedback feedback-correct";
    } else {
        feedback.textContent = `${correctCount} / ${inputs.length} 個正解。正解は ${correctAnswers.join("、")} です。`;
        feedback.className = "feedback feedback-wrong";
    }
    checkVerbFormsButton.hidden = true;
    nextButton.hidden = false;
}

checkVerbFormsButton.addEventListener("click", checkVerbForms);

function createChoices(targetWord, settings) {
    const answerKey = settings.answerKey;
    const correctAnswer = targetWord[answerKey].trim();
    const options = targetWord.choices?.[answerKey];

    if (
        !Array.isArray(options) ||
        options.length !== 4 ||
        options.some(option => typeof option !== "string") ||
        new Set(options.map(normalizeAnswer)).size !== 4 ||
        !options.some(option => normalizeAnswer(option) === normalizeAnswer(correctAnswer))
    ) {
        console.error(
            `4択データが不正です: ${targetWord.english}`,
            options
        );
        const warning = document.createElement("p");
        warning.className = "choice-warning";
        warning.textContent = "4択データに問題があります。";
        choices.appendChild(warning);
        feedback.textContent = "この問題はスキップできます。";
        nextButton.hidden = false;
        return;
    }

    shuffle(options).forEach(answer => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "choice-button";
        button.textContent = answer;
        button.dataset.answer = answer;

        button.addEventListener("click", () => {
            checkChoice(answer, correctAnswer);
        });

        choices.appendChild(button);
    });
}

toggleStarButton.addEventListener("click", () => {
    if (currentQuizWord) {
        toggleStar(currentQuizWord, toggleStarButton);
    }
});

flashStarButton.addEventListener("click", () => {
    if (flashWords.length > 0) {
        toggleStar(flashWords[flashIndex], flashStarButton);
    }
});

function checkChoice(selected, correctAnswer) {
    if (answered) return;
    answered = true;

    const isCorrect = normalizeAnswer(selected) === normalizeAnswer(correctAnswer);

    if (isCorrect) {
        score++;
        feedback.textContent = "正解！";
        feedback.classList.add("feedback-correct");
    } else {
        feedback.textContent = `不正解。正解は「${correctAnswer}」です。`;
        feedback.classList.add("feedback-wrong");
    }

    choices.querySelectorAll("button").forEach(button => {
        button.disabled = true;

        const isAnswer = normalizeAnswer(button.dataset.answer) === normalizeAnswer(correctAnswer);
        const isSelected = normalizeAnswer(button.dataset.answer) === normalizeAnswer(selected);

        if (isAnswer) {
            button.classList.add("is-correct");
        } else if (isSelected) {
            button.classList.add("is-wrong");
        }
    });

    nextButton.hidden = false;
}

spellingForm.addEventListener("submit", event => {
    event.preventDefault();
    if (answered) return;

    const word = sessionWords[currentIndex];
    const acceptedAnswerTexts = [
        word.english,
        ...(Array.isArray(word.spellingAnswers)
            ? word.spellingAnswers
            : [])
    ];
    
    const userAnswer = normalizeAnswer(spellingInput.value);
    const matchedAnswer = acceptedAnswerTexts.find(
        answer => normalizeAnswer(answer) === userAnswer
    );
    answered = true;
    if (matchedAnswer !== undefined) {
        score++;
        feedback.textContent = "正解！";
        feedback.classList.add("feedback-correct");
    } else {
        feedback.textContent =
            `不正解。正解例は「${acceptedAnswerTexts.join("」または「")}」です。`;
        feedback.classList.add("feedback-wrong");
    }
    showSpellingAlternatives(word, matchedAnswer ?? "");

    spellingInput.disabled = true;
    spellingForm.querySelector("button").disabled = true;
    nextButton.hidden = false;
});

nextButton.addEventListener("click", () => {
    if (finished) {
        showScreen("home");
        return;
    }
    currentIndex++;
    showQuestion();
});

function finishQuiz() {
    finished = true;
    hideSpellingHint();
    hideSpellingAlternatives();
    choices.hidden = true;
    spellingForm.hidden = true;
    verbFormQuiz.hidden = true;
    questionNumber.textContent = "学習終了";
    questionText.textContent = `${sessionWords.length}問中 ${score}問正解！`;
    feedback.textContent = `正答率：${Math.round(score / sessionWords.length * 100)}%`;
    feedback.className = "feedback feedback-correct";
    nextButton.textContent = "メニューに戻る";
    nextButton.hidden = false;
    toggleStarButton.hidden = true;
}

function startFlashcards() {
    const availableWords = getStudyWords();
    if (availableWords.length === 0) {
        loadStatus.textContent =
            "スター🤩をつけた単語・熟語がありません。";
        return;
    }
    flashWords = shuffle(availableWords);
    flashIndex = 0;
    flashRevealed = false;
    showScreen("flash");
    showFlashcard();
}

function showFlashcard() {
    const word = flashWords[flashIndex];
    renderStarButton(flashStarButton, word);
    flashRevealed = false;
    flashCardLabel.textContent = "英語";
    flashCardText.textContent = word.english;
    flashCardHint.textContent = "タップして日本語を表示";
    flashCard.setAttribute("aria-pressed", "false");
    const details = createStudyDetailsContent(word, "english");
    flashCardDetails.replaceChildren();
    if (details) {
        flashCardDetails.appendChild(details);
        flashCardDetails.hidden = false;
    } else {
        flashCardDetails.hidden = true;
    }
    flashProgress.textContent = `${flashIndex + 1} / ${flashWords.length} 枚目`;
}

flashCard.addEventListener("click", () => {
    const word = flashWords[flashIndex];
    flashRevealed = !flashRevealed;
    if (flashRevealed) {
        flashCardLabel.textContent = "日本語";
        flashCardText.textContent = word.japanese;
        flashCardHint.textContent = "タップして英語に戻す";
        const details = createStudyDetailsContent(word, "japanese");
        flashCardDetails.replaceChildren();
        if (details) {
            flashCardDetails.appendChild(details);
            flashCardDetails.hidden = false;
        } else {
            flashCardDetails.hidden = true;
        }
    } else {
        flashCardLabel.textContent = "英語";
        flashCardText.textContent = word.english;
        flashCardHint.textContent = "タップして日本語を表示";
        const details = createStudyDetailsContent(word, "english");
        flashCardDetails.replaceChildren();
        if (details) {
            flashCardDetails.appendChild(details);
            flashCardDetails.hidden = false;
        } else {
            flashCardDetails.hidden = true;
        }
    }
    flashCard.setAttribute("aria-pressed", String(flashRevealed));
});

document.getElementById("flashNext").addEventListener("click", () => {
    flashIndex++;
    if (flashIndex >= flashWords.length) {
        flashIndex = 0;
    }
    showFlashcard();
});

document.getElementById("backToMenu").addEventListener("click", () => {
    showScreen("home");
    const availableWords = getStudyWords();
    updateWordCount();
    if (starOnlyToggle.checked) {
        loadStatus.textContent =
            `スター🤩付きの出題対象：${availableWords.length}語`;
    } else {
        loadStatus.textContent =
            "すべての単語・熟語を出題します。";
    }
});

document.getElementById("flashBackToMenu").addEventListener("click", () => {
    showScreen("home");
    const availableWords = getStudyWords();
    updateWordCount();
    if (starOnlyToggle.checked) {
        loadStatus.textContent =
            `スター🤩付きの出題対象：${availableWords.length}語`;
    } else {
        loadStatus.textContent =
            "すべての単語・熟語を出題します。";
    }
});

function showSpellingHint(word) {
    const hintElement = document.getElementById("spellingHint");

    if (!hintElement) return;

    const hint = word?.spellingHint;

    if (typeof hint === "string" && hint.trim() !== "") {
        hintElement.textContent = `補足：${hint}`;
        hintElement.hidden = false;
    } else {
        hintElement.textContent = "";
        hintElement.hidden = true;
    }
}

function hideSpellingHint() {
    const hintElement = document.getElementById("spellingHint");

    if (!hintElement) return;

    hintElement.textContent = "";
    hintElement.hidden = true;
}

function showSpellingAlternatives(word, matchedAnswer = "") {
    const element = document.getElementById("spellingAlternatives");
    if (!element) return;
    const mainAnswer = normalizeAnswer(word.english);
    const alternatives = getAcceptedSpellingAnswers(word)
        .filter(answer => normalizeAnswer(answer) !== mainAnswer);
    if (alternatives.length === 0) {
        element.textContent = "";
        element.hidden = true;
        return;
    }
    const matchedAlternative = alternatives.find(
        answer => normalizeAnswer(answer) === normalizeAnswer(matchedAnswer)
    );
    if (matchedAlternative) {
        const otherAlternatives = alternatives.filter(
            answer => normalizeAnswer(answer) !== normalizeAnswer(matchedAlternative)
        );
        element.textContent =
            `「${matchedAlternative}」も別解として正解！` +
            (otherAlternatives.length
                ? `  ほかの別解：${otherAlternatives.join(" / ")}`
                : "");
    } else {
        element.textContent = `別解：${alternatives.join(" / ")}`;
    }
    element.hidden = false;
}

function hideSpellingAlternatives() {
    const element = document.getElementById("spellingAlternatives");
    if (!element) return;
    element.textContent = "";
    element.hidden = true;
}

function getAcceptedSpellingAnswers(word) {
    const answers = [
        word.english,
        ...(Array.isArray(word.spellingAnswers)
            ? word.spellingAnswers
            : [])
    ];
    const uniqueAnswers = new Map();
    for (const answer of answers) {
        if (typeof answer !== "string") continue;
        const normalized = normalizeAnswer(answer);
        if (normalized && !uniqueAnswers.has(normalized)) {
            uniqueAnswers.set(normalized, answer.trim());
        }
    }
    return [...uniqueAnswers.values()];
}

openWordListButton.addEventListener("click", openWordList);

closeWordListButton.addEventListener("click", closeWordList);

wordSearchInput.addEventListener("input", renderWordList);

document.querySelectorAll("[data-word-filter]").forEach(button => {
    button.addEventListener("click", () => {
        currentWordFilter = button.dataset.wordFilter;

        document.querySelectorAll("[data-word-filter]").forEach(filterButton => {
            filterButton.classList.toggle(
                "is-active",
                filterButton === button
            );
        });

        renderWordList();
    });
});

loadStarredWords();
showScreen("home");
loadWords();