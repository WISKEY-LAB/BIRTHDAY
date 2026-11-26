const audio = document.querySelector("#birthday-song");
const musicButtons = document.querySelectorAll(".music-toggle");

musicButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    if (!audio) return;
    if (audio.paused) {
      if (window.location.protocol === "file:") {
        musicButtons.forEach((item) => {
          item.querySelector(".music-label").textContent = "Use Live Server";
          item.title = "Open this page through VS Code Live Server or another local web server to play audio.";
        });
        return;
      }
      try {
        await audio.play();
        musicButtons.forEach((item) => {
          item.setAttribute("aria-pressed", "true");
          item.querySelector(".music-label").textContent = "Pause our song";
        });
      } catch (error) {
        const label = window.location.protocol === "file:"
          ? "Use Live Server"
          : "Song couldn't play";
        musicButtons.forEach((item) => {
          item.querySelector(".music-label").textContent = label;
          item.title = window.location.protocol === "file:"
            ? "Open this page through VS Code Live Server or another local web server to play audio."
            : "Check that birthday-song.mp3 is a valid audio file.";
        });
        console.error("Could not play the birthday song.", error);
      }
    } else {
      audio.pause();
      musicButtons.forEach((item) => {
        item.setAttribute("aria-pressed", "false");
        item.querySelector(".music-label").textContent = "Play our song";
      });
    }
  });
});

const modal = document.querySelector(".gift-modal");
if (modal) {
  const surprises = {
    mystery: {
      title: "The mystery parcel 🎁",
      message: "Allah tumhare liye har woh darwaza khole jo tumhari khushi aur taraqqi ki taraf jata ho. Tumhari hansi kabhi kam na ho aur tumhare sapne ek ek karke sach hon. Parcel mystery hai, isliye zyada detective mat banna 😏"
    }
  };
  const title = modal.querySelector("#modal-title");
  const message = modal.querySelector(".modal-message");
  const closeButton = modal.querySelector(".modal-close");
  const addressForm = modal.querySelector(".address-form");
  const addressInput = addressForm.querySelector("#delivery-address");
  const consentInput = addressForm.querySelector("#address-consent");
  const submitButton = addressForm.querySelector(".address-submit");
  const addressStatus = addressForm.querySelector(".address-status");
  let previousFocus;
  let selectedGift;

  function closeModal() {
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    if (previousFocus) previousFocus.focus();
  }

  document.querySelectorAll("[data-gift]").forEach((card) => {
    card.addEventListener("click", () => {
      const surprise = surprises[card.dataset.gift];
      if (!surprise) return;
      previousFocus = card;
      selectedGift = card.querySelector(".gift-card-title").textContent;
      title.textContent = surprise.title;
      message.textContent = surprise.message;
      addressForm.reset();
      addressStatus.textContent = "";
      submitButton.disabled = false;
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      document.body.classList.add("modal-open");
      addressInput.focus();
    });
  });
  addressForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!addressForm.reportValidity()) return;
    if (!consentInput.checked) return;
    submitButton.disabled = true;
    addressStatus.textContent = "Address Discord par bheja ja raha hai…";
    try {
      const response = await fetch("/api/address", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gift: selectedGift,
          address: addressInput.value.trim(),
          consent: consentInput.checked
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Address send nahi ho saka.");
      addressStatus.textContent = "Ho gaya! Address Discord channel par bhej diya 🎁";
      addressForm.reset();
    } catch (error) {
      addressStatus.textContent = error.message || "Address send nahi ho saka. Dobara try karo.";
      console.error("Could not submit the gift address.", error);
    } finally {
      submitButton.disabled = false;
    }
  });
  closeButton.addEventListener("click", closeModal);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modal.classList.contains("is-open")) closeModal();
  });
}
