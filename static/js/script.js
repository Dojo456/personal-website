const registerListeners = () => {
    const searchForm = document.getElementById("search-form");
    const searchInput = document.getElementById("query");
    const searchResults = document.getElementById("search-results");

    document.addEventListener("keydown", function (event) {
        if (event.altKey && event.key === "p") {
            searchForm.hidden = false;
            searchInput.value = "";
            searchInput.focus();
        }
    });

    let searchTimeout = null;

    searchInput.addEventListener("input", function (event) {
        const term = event.target.value;

        if (searchTimeout) {
            clearTimeout(searchTimeout);
        }

        searchTimeout = setTimeout(() => {
            fetch(`/search?query=${term}`)
                .then((response) => response.json())
                .then((data) => {
                    searchResults.innerHTML = "";
                    data.forEach((result) => {
                        const li = document.createElement("li");
                        li.innerHTML = result.description;
                        li.onclick = () => {
                            window.location.href = result.url;
                        };
                        searchResults.appendChild(li);
                    });
                })
                .catch((error) => {
                    console.error("Error:", error);
                });
        }, 200);
    });
};

registerListeners();

const insertWindows = () => {
    const titleBars = Array.from(
        document.getElementsByClassName("title-bar"),
    ).filter((t) => t.parentElement.classList.contains("window"));

    // For each title bar, add drag functionality and close/minimize buttons
    for (const titleBar of titleBars) {
        const parent = titleBar.parentElement;

        let isDragging = false;
        let offsetX = 0;
        let offsetY = 0;

        titleBar.style.cursor = "move";

        // Mouse up/down to start/stop drag
        titleBar.addEventListener("mousedown", (event) => {
            isDragging = true;
            offsetX = event.clientX - parent.offsetLeft;
            offsetY = event.clientY - parent.offsetTop;
            parent.style.position = "fixed";

            titleBars.forEach((t) => (t.parentElement.style.zIndex = "1"));
            parent.style.zIndex = "10";

            console.log(titleBar.style);

            event.preventDefault();
            event.stopPropagation();
        });
        titleBar.addEventListener("mouseup", () => {
            isDragging = false;
        });

        // Drag parent
        document.addEventListener("mousemove", (event) => {
            if (!isDragging) return;

            event.preventDefault();
            event.stopPropagation();

            const mouseX = event.clientX;
            const mouseY = event.clientY;

            window.requestAnimationFrame(() => {
                parent.style.left = mouseX - offsetX + "px";
                parent.style.top = mouseY - offsetY + "px";
            });
        });

        const buttonsToAdd = [];

        // Conditional adding of minimize button
        if (titleBar.classList.contains("has-minimize-button")) {
            // Need to search for element that will be considered to be "content", that element will have the hidden class added to it. All child nodes that are not the title bar will be considered, unless it has the "no-minimize" class

            const contentElements = [];

            for (const child of parent.children) {
                if (
                    child != titleBar &&
                    !child.classList.contains("no-minimize")
                ) {
                    // Qualifies as content element
                    contentElements.push(child);
                }
            }

            const btn = document.createElement("button");
            btn.className =
                "text-black w-6 h-6 flex items-center justify-center font-extrabold";

            // check if should actually initialize hidden as true, this only happens if all children are hidden on init
            let defaultHidden = true;

            for (const e of contentElements) {
                defaultHidden = defaultHidden && e.hidden;
            }

            // controls if the contents are hidden or open as a closure
            let contentsHidden = !defaultHidden;

            btn.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                for (const e of contentElements) {
                    e.hidden = contentsHidden;
                }

                btn.innerText = contentsHidden ? "🗖" : "_";

                contentsHidden = !contentsHidden;
            };
            btn.innerText = "_";
            buttonsToAdd.push(btn);
        }

        // Conditional adding of close button
        if (titleBar.classList.contains("has-close-button")) {
            const btn = document.createElement("button");
            btn.className =
                "text-black w-6 h-6 flex items-center justify-center font-extrabold";
            btn.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                parent.hidden = true;
            };
            btn.innerText = " X";
            buttonsToAdd.push(btn);
        }

        const buttonSpan = document.createElement("span");
        buttonSpan.className = "flex flex-row gap-1";
        for (const btn of buttonsToAdd) {
            buttonSpan.appendChild(btn);
        }

        titleBar.appendChild(buttonSpan);
    }
};

insertWindows();

const initSpotify = () => {
    const spotify = document.getElementById("spotify");
    const spotifyPlaceholder = document.getElementById("spotifyPlaceholder");
    const spotifyImg = document.getElementById("spotifyImg");
    const spotifyTrack = document.getElementById("spotifyTrack");
    const spotifyArtist = document.getElementById("spotifyArtist");
    const spotifyProgress = document.getElementById("spotifyProgress");
    const spotifyProgressTime = document.getElementById("spotifyProgressTime");
    const spotifyDurationTime = document.getElementById("spotifyDurationTime");

    let spotifyIsPlaying = true;

    function formatTime(ms) {
        const mins = Math.floor(ms / 1000 / 60);
        const secs = Math.floor(ms / 1000 - mins * 60)
            .toString()
            .padStart(2, "0");

        return `${mins}:${secs}`;
    }

    async function updateSpotifyPlayback() {
        const resp = await fetch("/spotify/playback_state");
        const data = await resp.json();

        if (Object.keys(data).length > 0) {
            spotify.hidden = false;
            spotifyPlaceholder.hidden = true;

            spotifyImg.src = data.cover_image.url;
            spotifyImg.width = data.cover_image.width;
            spotifyImg.height = data.cover_image.height;
            spotifyImg.alt = data.album;
            spotify.href = data.link;
            spotifyTrack.innerText = data.track;
            spotifyArtist.innerText = data.artist;
            spotifyProgress.max = data.duration_ms;
            spotifyProgress.value = data.progress_ms;
            spotifyDurationTime.textContent = formatTime(data.duration_ms);
            spotifyProgressTime.textContent = formatTime(data.progress_ms);
            spotifyIsPlaying = data.is_playing;
        } else {
            spotify.hidden = true;
            spotifyPlaceholder.hidden = false;
        }
    }

    const progressUpdateInterval = 1000;
    const fetchInterval = 5000;

    let fetching = false;
    let lastFetched = 0;

    function spotifyInterval() {
        spotifyProgressTime.textContent = formatTime(spotifyProgress.value);

        if (spotifyIsPlaying) {
            spotifyProgress.value += progressUpdateInterval;
        }

        if (
            (Date.now() > lastFetched + fetchInterval ||
                spotifyProgress.value >= spotifyProgress.max) &&
            !fetching
        ) {
            fetching = true;
            updateSpotifyPlayback().finally(() => {
                fetching = false;
                lastFetched = Date.now();
            });
        }
    }

    spotifyInterval();

    setInterval(spotifyInterval, progressUpdateInterval);
};

initSpotify();

import {
    AccessibilityHelp,
    Autoformat,
    AutoImage,
    Autosave,
    BlockQuote,
    Bold,
    ClassicEditor,
    CloudServices,
    Code,
    CodeBlock,
    Essentials,
    Heading,
    ImageBlock,
    ImageInline,
    ImageInsert,
    ImageInsertViaUrl,
    ImageResize,
    ImageStyle,
    ImageToolbar,
    ImageUpload,
    Indent,
    IndentBlock,
    Italic,
    Link,
    List,
    ListProperties,
    MediaEmbed,
    Paragraph,
    PasteFromOffice,
    SelectAll,
    SimpleUploadAdapter,
    SourceEditing,
    Table,
    TableCaption,
    TableCellProperties,
    TableColumnResize,
    TableProperties,
    TableToolbar,
    TextTransformation,
    TodoList,
    Underline,
    Undo,
} from "ckeditor5";

export async function createEditor(element) {
    const editorConfig = {
        toolbar: {
            items: [
                "undo",
                "redo",
                "|",
                "sourceEditing",
                "|",
                "heading",
                "|",
                "bold",
                "italic",
                "underline",
                "code",
                "|",
                "link",
                "insertImage",
                "mediaEmbed",
                "insertTable",
                "blockQuote",
                "codeBlock",
                "|",
                "bulletedList",
                "numberedList",
                "todoList",
                "outdent",
                "indent",
            ],
            shouldNotGroupWhenFull: false,
        },
        plugins: [
            AccessibilityHelp,
            Autoformat,
            AutoImage,
            Autosave,
            BlockQuote,
            Bold,
            CloudServices,
            Code,
            CodeBlock,
            Essentials,
            Heading,
            ImageBlock,
            ImageInline,
            ImageInsert,
            ImageInsertViaUrl,
            ImageResize,
            ImageStyle,
            ImageToolbar,
            ImageUpload,
            Indent,
            IndentBlock,
            Italic,
            Link,
            List,
            ListProperties,
            MediaEmbed,
            Paragraph,
            PasteFromOffice,
            SelectAll,
            SimpleUploadAdapter,
            SourceEditing,
            Table,
            TableCaption,
            TableCellProperties,
            TableColumnResize,
            TableProperties,
            TableToolbar,
            TextTransformation,
            TodoList,
            Underline,
            Undo,
        ],
        heading: {
            options: [
                {
                    model: "paragraph",
                    title: "Paragraph",
                    class: "ck-heading_paragraph",
                },
                {
                    model: "heading1",
                    view: "h1",
                    title: "Heading 1",
                    class: "ck-heading_heading1",
                },
                {
                    model: "heading2",
                    view: "h2",
                    title: "Heading 2",
                    class: "ck-heading_heading2",
                },
                {
                    model: "heading3",
                    view: "h3",
                    title: "Heading 3",
                    class: "ck-heading_heading3",
                },
                {
                    model: "heading4",
                    view: "h4",
                    title: "Heading 4",
                    class: "ck-heading_heading4",
                },
                {
                    model: "heading5",
                    view: "h5",
                    title: "Heading 5",
                    class: "ck-heading_heading5",
                },
                {
                    model: "heading6",
                    view: "h6",
                    title: "Heading 6",
                    class: "ck-heading_heading6",
                },
            ],
        },
        image: {
            toolbar: [
                "imageTextAlternative",
                "|",
                "imageStyle:inline",
                "imageStyle:wrapText",
                "imageStyle:breakText",
                "|",
                "resizeImage",
            ],
        },
        link: {
            addTargetToExternalLinks: true,
            defaultProtocol: "https://",
            decorators: {
                toggleDownloadable: {
                    mode: "manual",
                    label: "Downloadable",
                    attributes: {
                        download: "file",
                    },
                },
            },
        },
        list: {
            properties: {
                styles: true,
                startIndex: true,
                reversed: true,
            },
        },
        placeholder: "Type or paste your content here!",
        table: {
            contentToolbar: [
                "tableColumn",
                "tableRow",
                "mergeTableCells",
                "tableProperties",
                "tableCellProperties",
            ],
        },
    };

    return ClassicEditor.create(element, editorConfig);
}
