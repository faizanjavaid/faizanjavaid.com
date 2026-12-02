<?php
/**
 * Contact form handler — sends submissions to info@faizanjavaid.com.
 * Returns JSON: { ok: bool, message: string }
 */

header('Content-Type: application/json; charset=utf-8');

const TO_EMAIL   = 'info@faizanjavaid.com';
const FROM_EMAIL = 'no-reply@faizanjavaid.com'; // must be on your domain so mail isn't rejected as spoofed
const FROM_NAME  = 'faizanjavaid.com Contact Form';

function respond(int $status, bool $ok, string $message): void
{
    http_response_code($status);
    echo json_encode(['ok' => $ok, 'message' => $message]);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    respond(405, false, 'Method not allowed.');
}

// Honeypot: real users never fill this hidden field.
if (!empty($_POST['website'])) {
    respond(200, true, 'Thanks! Your message has been sent.');
}

// Simple rate limit: one message per 30 seconds per session.
session_start();
if (isset($_SESSION['last_contact']) && time() - $_SESSION['last_contact'] < 30) {
    respond(429, false, 'Please wait a moment before sending another message.');
}

$name    = trim((string)($_POST['name'] ?? ''));
$email   = trim((string)($_POST['email'] ?? ''));
$message = trim((string)($_POST['message'] ?? ''));

// Strip line breaks from header-bound values to prevent header injection.
$name  = str_replace(["\r", "\n"], ' ', $name);
$email = str_replace(["\r", "\n"], '', $email);

if ($name === '' || $email === '' || $message === '') {
    respond(422, false, 'Please fill in all fields.');
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(422, false, 'Please enter a valid email address.');
}
if (mb_strlen($name) > 100 || mb_strlen($message) > 5000) {
    respond(422, false, 'Your message is too long.');
}

$subject = 'New contact form message from ' . $name;
$body = "You received a new message from the website contact form.\n\n"
      . "Name: {$name}\n"
      . "Email: {$email}\n"
      . 'IP: ' . ($_SERVER['REMOTE_ADDR'] ?? 'unknown') . "\n"
      . 'Date: ' . date('Y-m-d H:i:s') . "\n\n"
      . "Message:\n{$message}\n";

$encodedSubject  = '=?UTF-8?B?' . base64_encode($subject) . '?=';
$encodedFromName = '=?UTF-8?B?' . base64_encode(FROM_NAME) . '?=';
$encodedReplyName = '=?UTF-8?B?' . base64_encode($name) . '?=';

$headers = [
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    "From: {$encodedFromName} <" . FROM_EMAIL . '>',
    "Reply-To: {$encodedReplyName} <{$email}>",
    'X-Mailer: PHP/' . phpversion(),
];

$sent = @mail(TO_EMAIL, $encodedSubject, $body, implode("\r\n", $headers), '-f' . FROM_EMAIL);

if (!$sent) {
    respond(500, false, 'Sorry, your message could not be sent. Please email info@faizanjavaid.com directly.');
}

$_SESSION['last_contact'] = time();
respond(200, true, 'Thanks! Your message has been sent. I’ll get back to you soon.');
