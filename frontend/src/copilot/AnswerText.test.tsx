import { render, screen, within } from '@testing-library/react';
import { AnswerText } from './AnswerText';

function show(text: string) {
  const { container } = render(<AnswerText text={text} />);
  return container;
}

describe('AnswerText', () => {
  it('shows paragraphs, keeping line breaks within one', () => {
    const container = show('First paragraph.\nSame paragraph.\n\nSecond paragraph.');
    const paragraphs = container.querySelectorAll('p');
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[0].querySelectorAll('br')).toHaveLength(1);
    expect(paragraphs[1]).toHaveTextContent('Second paragraph.');
  });

  it('shows bulleted and numbered lists, even straight after a line of text', () => {
    show(
      '2 deals close this month:\n- Acme store rollout\n* Northwind renewal\n\n1. Call Maria\n2) Send the quote',
    );
    const [bullets, numbers] = screen.getAllByRole('list');
    expect(bullets.tagName).toBe('UL');
    expect(
      within(bullets)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Acme store rollout', 'Northwind renewal']);
    expect(numbers.tagName).toBe('OL');
    expect(within(numbers).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('2 deals close this month:').tagName).toBe('SPAN');
  });

  it('shows **bold** as bold', () => {
    show('The **Acme store rollout** is late, and so is **Northwind**.');
    expect(screen.getByText('Acme store rollout').tagName).toBe('STRONG');
    expect(screen.getByText('Northwind').tagName).toBe('STRONG');
  });

  it('shows links, images and HTML as the plain characters, and loads nothing', () => {
    const text =
      'See [the site](https://evil.example) ![pixel](https://evil.example/p.png) <img src="https://evil.example/x.png" onerror="alert(1)"> <a href="https://evil.example">here</a> <script>alert(1)</script>';
    const container = show(text);
    expect(container.querySelector('img, a, script, iframe')).toBeNull();
    expect(container).toHaveTextContent(text);
  });

  it('leaves stray asterisks as they are', () => {
    const container = show('5 * 3 is **15 and ** odd');
    expect(container.querySelector('strong')).toBeNull();
    expect(container).toHaveTextContent('5 * 3 is **15 and ** odd');
  });
});
