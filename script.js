const DATA_URL = "./words.json";
let words = [];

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

let currentMode = null;
let sessionWords = [];
let currentIndex = 0;
let score = 0;
let answered = false;
let finished = false;
let flashWords = [];
let flashIndex = 0;
let flashRevealed = false;

function shuffle(array) {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}
function showScreen(screenName) {
    homeScreen.hidden = screenName !== "home";
    quizScreen.hidden = screenName !== "quiz";
    flashScreen.hidden = screenName !== "flash";
}
async function loadWords() {
    try {
        const response = await fetch(DATA_URL);
        if (!response.ok) {
            throw new Error("JSONファイルを読み込めませんでした。");
        }
        const data = await response.json();
        if (!Array.isArray(data.words)) {
            throw new Error("words 配列が見つかりません。");
        }
        words = data.words.filter(word => {
            return (
                typeof word.english === "string" &&
                word.english.trim() !== "" &&
                typeof word.japanese === "string" &&
                word.japanese.trim() !== ""
            );
        });
        if (words.length === 0) {
            throw new Error("登録されている単語がありません。");
        }
        wordCount.textContent =
            `登録単語数：${words.length}語`;
        loadStatus.textContent = "単語データを読み込みました。";
    } catch (error) {
        console.error(error);
        loadStatus.textContent =
            "単語データの読み込みに失敗しました。words.jsonを確認してください。";
        wordCount.textContent = "読み込みエラー";
    }
}
const modeSettings = {
    "ja-en": {
        title: "日本語 → 英語（4択）",
        getQuestion: word => word.japanese,
        getAnswer: word => word.english
    },
    "en-ja": {
        title: "英語 → 日本語（4択）",
        getQuestion: word => word.english,
        getAnswer: word => word.japanese
    },
    "spelling": {
        title: "日本語 → 英語（スペル入力）",
        getQuestion: word => word.japanese,
        getAnswer: word => word.english
    }
};
document.querySelectorAll("[data-mode]").forEach(button => {
    button.addEventListener("click", () => {
        if (words.length === 0) return;
        const mode = button.dataset.mode;
        if (mode === "flashcard") {
            startFlashcards();
        } else {
            startQuiz(mode);
        }
    });
});
function startQuiz(mode) {
    currentMode = mode;
    sessionWords = shuffle(words);
    currentIndex = 0;
    score = 0;
    answered = false;
    finished = false;
    modeTitle.textContent = modeSettings[mode].title;
    showScreen("quiz");
    showQuestion();
}
function showQuestion() {
    if (currentIndex >= sessionWords.length) {
        finishQuiz();
        return;
    }
    const word = sessionWords[currentIndex];
    const settings = modeSettings[currentMode];
    answered = false;
    questionNumber.textContent =
        `${currentIndex + 1} / ${sessionWords.length} 問目`;
    questionText.textContent = settings.getQuestion(word);
    feedback.textContent = "";
    nextButton.hidden = true;
    choices.replaceChildren();
    if (currentMode === "spelling") {
        choices.hidden = true;
        spellingForm.hidden = false;
        spellingInput.value = "";
        spellingInput.disabled = false;
        spellingForm.querySelector("button").disabled = false;
        spellingInput.focus();
    } else {
        spellingForm.hidden = true;
        choices.hidden = false;
        createChoices(word, settings);
    }
}
function createChoices(targetWord, settings) {
    const correctAnswer = settings.getAnswer(targetWord);
    const otherWords = words.filter(word => {
        return word.id !== targetWord.id;
    });
    const incorrectAnswers = shuffle(otherWords)
        .map(word => settings.getAnswer(word))
        .filter(answer => answer !== correctAnswer)
        .filter((answer, index, array) => {
            return array.indexOf(answer) === index;
        })
        .slice(0, 3);
    const options = shuffle([
        correctAnswer,
        ...incorrectAnswers
    ]);
    options.forEach(answer => {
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
function checkChoice(selected, correctAnswer) {
    if (answered) return;
    answered = true;
    const isCorrect = selected === correctAnswer;
    if (isCorrect) {
        score++;
    }
    choices.querySelectorAll("button").forEach(button => {
        button.disabled = true;
        if (button.dataset.answer === correctAnswer) {
            button.classList.add("is-correct");
        }
        if (
            button.dataset.answer === selected &&
            !isCorrect
        ) {
            button.classList.add("is-wrong");
        }
    });
    if (isCorrect) {
        feedback.textContent = "正解！";
    } else {
        feedback.textContent =
            `不正解。正解は「${correctAnswer}」です。`;
    }
    nextButton.hidden = false;
}
spellingForm.addEventListener("submit", event => {
    event.preventDefault();
    if (answered) return;
    const word = sessionWords[currentIndex];
    const correctAnswer = word.english.trim().toLowerCase();
    const userAnswer = spellingInput.value
        .trim()
        .toLowerCase();
    answered = true;
    const isCorrect = userAnswer === correctAnswer;
    if (isCorrect) {
        score++;
        feedback.textContent = "正解！";
    } else {
        feedback.textContent =
            `不正解。正解は「${word.english}」です。`;
    }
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
    choices.hidden = true;
    spellingForm.hidden = true;
    questionNumber.textContent = "学習終了";
    questionText.textContent =
        `${sessionWords.length}問中 ${score}問正解！`;
    feedback.textContent =
        "おつかれさまでした！";
    nextButton.textContent = "メニューに戻る";
    nextButton.hidden = false;
}
function startFlashcards() {
    flashWords = shuffle(words);
    flashIndex = 0;
    flashRevealed = false;
    showScreen("flash");
    showFlashcard();
}
function showFlashcard() {
    const word = flashWords[flashIndex];
    flashRevealed = false;
    flashCardLabel.textContent = "英語";
    flashCardText.textContent = word.english;
    flashCardHint.textContent =
        "タップして日本語を表示";
    flashCard.setAttribute("aria-pressed", "false");
    flashProgress.textContent =
        `${flashIndex + 1} / ${flashWords.length} 枚目`;
}
flashCard.addEventListener("click", () => {
    const word = flashWords[flashIndex];
    flashRevealed = !flashRevealed;
    if (flashRevealed) {
        flashCardLabel.textContent = "日本語";
        flashCardText.textContent = word.japanese;
        flashCardHint.textContent =
            "タップして英語に戻す";
    } else {
        flashCardLabel.textContent = "英語";
        flashCardText.textContent = word.english;
        flashCardHint.textContent =
            "タップして日本語を表示";
    }
    flashCard.setAttribute(
        "aria-pressed",
        String(flashRevealed)
    );
});
document.getElementById("flashNext").addEventListener("click", () => {
    flashIndex++;
    if (flashIndex >= flashWords.length) {
        flashIndex = 0;
    }
    showFlashcard();
});
document.getElementById("backToMenu").addEventListener(
    "click",
    () => showScreen("home")
);
document.getElementById("flashBackToMenu").addEventListener(
    "click",
    () => showScreen("home")
);
showScreen("home");
loadWords();