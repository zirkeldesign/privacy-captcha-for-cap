<?php

declare(strict_types=1);

use ZirkelDesign\CapCaptcha\Integration\GravityForms\Validator;
use ZirkelDesign\CapCaptcha\Integration\GravityForms\VerifiedState;
use ZirkelDesign\CapCaptcha\Verification\TokenVerifier;

beforeEach(function (): void {
    $_POST = [];
    cap_reset_options();
    cap_reset_remote_stub();
    cap_reset_filters();
    cap_reset_transients();
});

/**
 * Solve the challenge on page 1 of a 3-page form, then return a validator that
 * still holds the resulting state. Mirrors a manually placed Cap field.
 */
function capSolveOnPageOne(string $uniqueId = 'abc123', ?WP_Error $remote = null): Validator
{
    $validator = new Validator(new TokenVerifier(capFakeSettings()));

    $_POST['gform_unique_id'] = $uniqueId;
    $_POST['cap-token'] = 'good-token';
    $GLOBALS['__cap_remote_response'] = $remote ?? ['body' => '{"success":true}'];
    capGfPaging(1, 2);

    $validator->validate(capForm(capCaptchaField(4, 1)));

    unset($_POST['cap-token']);
    cap_reset_remote_stub();

    return $validator;
}

it('carries a page 1 verification through to the final submit', function (): void {
    $validator = capSolveOnPageOne();

    capGfPaging(3, 0);
    $field = capCaptchaField(4, 1);

    $result = $validator->validate(capForm($field));

    expect($result['is_valid'])->toBeTrue();
    expect($field->failed_validation)->toBeFalse();
});

it('does not carry over to a different submission id', function (): void {
    $validator = capSolveOnPageOne('abc123');

    $_POST['gform_unique_id'] = 'def456';
    capGfPaging(3, 0);

    expect($validator->validate(capForm(capCaptchaField(4, 1)))['is_valid'])->toBeFalse();
});

it('does not carry over without a usable submission id', function (): void {
    $validator = capSolveOnPageOne('abc123');

    capGfPaging(3, 0);

    // Missing entirely.
    unset($_POST['gform_unique_id']);
    expect($validator->validate(capForm(capCaptchaField(4, 1)))['is_valid'])->toBeFalse();

    // Present but not the alphanumeric shape GF emits.
    $_POST['gform_unique_id'] = 'abc-123';
    expect($validator->validate(capForm(capCaptchaField(4, 1)))['is_valid'])->toBeFalse();
});

it('carries the fail-open verdict forward so the entry stays flagged', function (): void {
    $settings = capFailOpenSettings(true);
    $validator = new Validator(new TokenVerifier($settings));

    $_POST['gform_unique_id'] = 'abc123';
    $_POST['cap-token'] = 'tok';
    $GLOBALS['__cap_remote_response'] = new WP_Error('down', 'unreachable');
    capGfPaging(1, 2);

    expect($validator->validate(capForm(capCaptchaField(4, 1)))['is_valid'])->toBeTrue();
    expect($validator->wasLastFailOpen())->toBeTrue();

    unset($_POST['cap-token']);
    cap_reset_remote_stub();
    capGfPaging(3, 0);

    expect($validator->validate(capForm(capCaptchaField(4, 1)))['is_valid'])->toBeTrue();
    expect($validator->wasLastFailOpen())->toBeTrue();
});

it('survives a failed final submit and is consumed only when the entry is saved', function (): void {
    capSolveOnPageOne();
    capGfPaging(3, 0);

    // The visitor fixes some other field and resubmits — the single-use token
    // is long gone, so this must keep working.
    $failed = new Validator(new TokenVerifier(capFakeSettings()));
    expect($failed->validate(capForm(capCaptchaField(4, 1)))['is_valid'])->toBeTrue();
    $failed->returnUnspent();

    $saved = new Validator(new TokenVerifier(capFakeSettings()));
    expect($saved->validate(capForm(capCaptchaField(4, 1)))['is_valid'])->toBeTrue();
    $saved->entrySaved(1);
    $saved->returnUnspent();

    $replay = new Validator(new TokenVerifier(capFakeSettings()));
    expect($replay->validate(capForm(capCaptchaField(4, 1)))['is_valid'])->toBeFalse();
});

it('lets only one of several final submits sent at once use an earlier proof', function (): void {
    capSolveOnPageOne();
    capGfPaging(3, 0);

    // Two requests with the same unique id, the second validated before the
    // first has saved its entry: each request has its own validator.
    $first = new Validator(new TokenVerifier(capFakeSettings()));
    $second = new Validator(new TokenVerifier(capFakeSettings()));

    expect($first->validate(capForm(capCaptchaField(4, 1)))['is_valid'])->toBeTrue();
    expect($second->validate(capForm(capCaptchaField(4, 1)))['is_valid'])->toBeFalse();
});

it('does not let a final submit share its token with a tokenless one sent at once', function (): void {
    $_POST['gform_unique_id'] = 'abc123';
    $_POST['cap-token'] = 'good-token';
    $GLOBALS['__cap_remote_response'] = ['body' => '{"success":true}'];
    capGfPaging(1, 0);

    $withToken = new Validator(new TokenVerifier(capFakeSettings()));
    expect($withToken->validate(capForm(capCaptchaField(2, 1)))['is_valid'])->toBeTrue();

    unset($_POST['cap-token']);
    $withoutToken = new Validator(new TokenVerifier(capFakeSettings()));
    expect($withoutToken->validate(capForm(capCaptchaField(2, 1)))['is_valid'])->toBeFalse();
});

it('keeps a token verified on a final submit that saved no entry', function (): void {
    $_POST['gform_unique_id'] = 'abc123';
    $_POST['cap-token'] = 'good-token';
    $GLOBALS['__cap_remote_response'] = ['body' => '{"success":true}'];
    capGfPaging(1, 0);

    $failed = new Validator(new TokenVerifier(capFakeSettings()));
    $failed->validate(capForm(capCaptchaField(2, 1)));
    $failed->returnUnspent();

    unset($_POST['cap-token']);
    cap_reset_remote_stub();
    $corrected = new Validator(new TokenVerifier(capFakeSettings()));
    expect($corrected->validate(capForm(capCaptchaField(2, 1)))['is_valid'])->toBeTrue();
});

it('keeps an earlier proof for pages that come before the final submit', function (): void {
    capSolveOnPageOne();

    // Back to page 1 and on again without a token: nothing is spent yet.
    capGfPaging(1, 2);
    $again = new Validator(new TokenVerifier(capFakeSettings()));
    expect($again->validate(capForm(capCaptchaField(4, 1)))['is_valid'])->toBeTrue();

    capGfPaging(3, 0);
    $final = new Validator(new TokenVerifier(capFakeSettings()));
    expect($final->validate(capForm(capCaptchaField(4, 1)))['is_valid'])->toBeTrue();
});

it('does not demand a token when navigating backwards', function (): void {
    $validator = new Validator(new TokenVerifier(capFakeSettings()));

    // Page 3 back to page 2, widget on page 3. GF skips validation for backward
    // navigation; the predicate must not fire either.
    capGfPaging(2, 1);

    expect($validator->validate(capForm(capCaptchaField(4, 3)))['is_valid'])->toBeTrue();
});
