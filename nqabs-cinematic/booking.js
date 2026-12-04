/* Booking form validation and WhatsApp request generation. */
(function () {
  var WA_NUMBER = '27635486839';
  var form = document.getElementById('consultationForm');
  if (!form) return;

  var note = document.getElementById('bookNote');
  var dateEl = document.getElementById('bDate');
  var timeEl = document.getElementById('bTime');
  var modeEl = form.elements.mode;
  var modal = document.getElementById('successModal');
  var submitBtn = form.querySelector('button[type="submit"]');

  if (modeEl && modeEl.options.length < 2) {
    modeEl.innerHTML = '<option>On-site visit</option><option>Virtual (video call)</option>';
  }

  var SLOTS = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'];

  function iso(date) {
    var month = ('0' + (date.getMonth() + 1)).slice(-2);
    var day = ('0' + date.getDate()).slice(-2);
    return date.getFullYear() + '-' + month + '-' + day;
  }

  var today = new Date();
  var maxDate = new Date();
  maxDate.setMonth(maxDate.getMonth() + 6);
  dateEl.min = iso(today);
  dateEl.max = iso(maxDate);

  function fillTimes() {
    var previous = timeEl.value;
    timeEl.innerHTML = '<option value="" disabled selected>Select a time</option>';
    if (dateEl.value && new Date(dateEl.value + 'T00:00:00').getDay() === 0) return;

    var current = new Date();
    var isToday = dateEl.value === iso(current);
    SLOTS.forEach(function (slot) {
      if (isToday && parseInt(slot, 10) <= current.getHours()) return;
      var option = document.createElement('option');
      option.value = option.textContent = slot;
      timeEl.appendChild(option);
    });
    if (previous && SLOTS.indexOf(previous) > -1) timeEl.value = previous;
  }

  fillTimes();
  dateEl.addEventListener('change', fillTimes);

  function setError(field, message) {
    var label = field.closest('label');
    var error = label.querySelector('.field-error');
    if (message) {
      if (!error) {
        error = document.createElement('small');
        error.className = 'field-error';
        error.setAttribute('role', 'alert');
        label.appendChild(error);
      }
      error.textContent = message;
      label.classList.add('has-error');
      field.setAttribute('aria-invalid', 'true');
    } else {
      if (error) error.remove();
      label.classList.remove('has-error');
      field.removeAttribute('aria-invalid');
    }
  }

  var rules = {
    firstName: function (value) {
      return value.trim().length < 2 ? 'Please enter your first name.' : '';
    },
    lastName: function (value) {
      return value.trim().length < 2 ? 'Please enter your last name.' : '';
    },
    email: function (value) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()) ? '' : 'Enter a valid email address.';
    },
    phone: function (value) {
      var digits = value.replace(/[\s\-()]/g, '');
      return /^(\+27|0027|0)[1-9]\d{8}$/.test(digits) || /^\+\d{8,15}$/.test(digits)
        ? '' : 'Enter a valid phone number, e.g. 063 548 6839.';
    },
    service: function (value) {
      return value ? '' : 'Please choose a service.';
    },
    description: function (value) {
      return value.trim().length && value.trim().length < 10
        ? 'Add a little more detail (10+ characters), or leave it empty.' : '';
    },
    date: function (value) {
      if (!value) return 'Please pick a date.';
      var selected = new Date(value + 'T00:00:00');
      var startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      if (selected < startOfToday) return 'Date cannot be in the past.';
      if (selected > new Date(dateEl.max + 'T23:59:59')) return 'Please choose a date within the next six months.';
      if (selected.getDay() === 0) return 'We do not take consultations on Sundays.';
      return '';
    },
    time: function (value) {
      return value ? '' : 'Please pick a time.';
    }
  };

  Object.keys(rules).forEach(function (name) {
    var field = form.elements[name];
    if (!field) return;
    var eventName = field.tagName === 'SELECT' || field.type === 'date' ? 'change' : 'blur';
    field.addEventListener(eventName, function () {
      setError(field, rules[name](field.value));
    });
    field.addEventListener('input', function () {
      if (field.getAttribute('aria-invalid')) setError(field, rules[name](field.value));
    });
  });

  function validate() {
    var firstInvalid = null;
    Object.keys(rules).forEach(function (name) {
      var field = form.elements[name];
      if (!field) return;
      var message = rules[name](field.value);
      setError(field, message);
      if (message && !firstInvalid) firstInvalid = field;
    });
    return firstInvalid;
  }

  function prettyDate(value) {
    return new Date(value + 'T00:00:00').toLocaleDateString('en-ZA', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  function titleCase(value) {
    return value.trim().replace(/\s+/g, ' ').toLowerCase().replace(/(^|[\s\-'])([a-z])/g, function (match, prefix, letter) {
      return prefix + letter.toUpperCase();
    });
  }

  function tidyPhone(value) {
    var digits = value.replace(/[\s\-()]/g, '');
    if (/^(\+27|0027|0)\d{9}$/.test(digits)) {
      digits = digits.replace(/^(\+27|0027)/, '0');
      return digits.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3');
    }
    return value.trim();
  }

  function sentence(value) {
    value = value.trim().replace(/\s+/g, ' ');
    value = value.charAt(0).toUpperCase() + value.slice(1);
    return /[.!?]$/.test(value) ? value : value + '.';
  }

  function buildMessage(data) {
    var virtual = /virtual/i.test(data.mode);
    var lines = [
      'Hello Nqabs Woodwork Projects,',
      '',
      'My name is ' + titleCase(data.firstName) + ' ' + titleCase(data.lastName) +
        ', and I would like to book ' + (virtual ? 'a virtual' : 'an on-site') +
        ' consultation about *' + data.service + '*.',
      '',
      '*Preferred appointment*',
      '- Date: ' + prettyDate(data.date),
      '- Time: ' + data.time,
      '- Type: ' + data.mode,
      ''
    ];
    if (data.description.trim()) {
      lines.push('*About the project*', sentence(data.description), '');
    }
    lines.push(
      '*Contact details*',
      '- Phone: ' + tidyPhone(data.phone),
      '- Email: ' + data.email.trim().toLowerCase(),
      '',
      'Please let me know if this time suits you, or suggest another that works. Thank you, I look forward to hearing from you.'
    );
    return lines.join('\n');
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    event.stopImmediatePropagation();

    var firstInvalid = validate();
    if (firstInvalid) {
      note.textContent = 'Please fix the highlighted fields.';
      note.className = 'form-note is-error';
      firstInvalid.focus();
      return;
    }

    var data = {};
    Array.prototype.forEach.call(form.elements, function (field) {
      if (field.name) data[field.name] = field.value;
    });

    var url = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(buildMessage(data));
    note.textContent = '';
    note.className = 'form-note';
    document.getElementById('confirmDate').textContent = 'Date: ' + prettyDate(data.date);
    document.getElementById('confirmTime').textContent = 'Time: ' + data.time + ' (' + data.mode + ')';
    document.getElementById('sendWhatsApp').href = url;
    modal.classList.remove('hidden');

    submitBtn.disabled = true;
    window.open(url, '_blank', 'noopener');
    setTimeout(function () {
      submitBtn.disabled = false;
    }, 1500);
  }, true);

  document.getElementById('closeModal').addEventListener('click', function () {
    modal.classList.add('hidden');
    form.reset();
    fillTimes();
    form.querySelectorAll('.has-error').forEach(function (label) {
      label.classList.remove('has-error');
    });
    form.querySelectorAll('.field-error').forEach(function (error) {
      error.remove();
    });
    form.querySelectorAll('[aria-invalid]').forEach(function (field) {
      field.removeAttribute('aria-invalid');
    });
    note.textContent = '';
    note.className = 'form-note';
  });
})();
