import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EnquirySection from './EnquirySection';
import { siteContact } from '@/lib/site-contact';

const json = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

describe('EnquirySection: the home page "Ask about joining" form', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => vi.unstubAllGlobals());

  const renderForm = () => render(<EnquirySection contact={siteContact()} headingClass="" />);

  it('offers WhatsApp, a call and email, to the first number in the footer', () => {
    renderForm();
    expect(screen.getByRole('link', { name: /WhatsApp/ }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\/918919057248\?text=Hello%20Sindhu/);
    expect(screen.getByRole('link', { name: /Call/ }).getAttribute('href')).toBe('tel:+918919057248');
    expect(screen.getByRole('link', { name: /Email/ }).getAttribute('href')).toMatch(/^mailto:sindhu\.mathswiz@gmail\.com\?subject=/);
  });

  it('sends what was filled in (not the empty fields), then thanks the visitor', async () => {
    fetchMock.mockReturnValue(json(201, { ok: true, message: 'Thank you. Sindhu will call or message you on WhatsApp soon.' }));
    renderForm();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ravi Kumar' } });
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '98765 43210' } });
    fireEvent.click(screen.getByLabelText('A parent'));
    fireEvent.change(screen.getByLabelText('Class'), { target: { value: 'Class 12' } });
    fireEvent.change(screen.getByLabelText(/like to know about/), { target: { value: 'A demo class' } });
    fireEvent.click(screen.getByRole('button', { name: /Send to Sindhu/ }));

    await screen.findByText('Message sent');
    expect(screen.getByText(/Sindhu will call or message you/)).toBeTruthy();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/enquiries');
    expect(JSON.parse(init.body)).toEqual({ name: 'Ravi Kumar', phone: '98765 43210', role: 'Parent', studentClass: 'Class 12', wants: 'A demo class' });
  });

  it('shows the server\'s message beside each field to fix, and clears it as the field is edited', async () => {
    fetchMock.mockReturnValue(json(400, { error: 'Please check the highlighted fields.', fields: { phone: 'Enter a 10-digit mobile number' } }));
    renderForm();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ravi' } });
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: /Send to Sindhu/ }));

    await screen.findByText('Enter a 10-digit mobile number');
    expect(screen.getByLabelText('Mobile number').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('alert').textContent).toBe('Please check the highlighted fields.');
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '9876543210' } });
    expect(screen.queryByText('Enter a 10-digit mobile number')).toBeNull();
  });

  it('points to call or WhatsApp when too many tries came from one connection', async () => {
    fetchMock.mockReturnValue(json(429, { error: 'Too many requests. Please try again later.' }));
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: /Send to Sindhu/ }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/wait a minute, or call or WhatsApp/));
  });
});
