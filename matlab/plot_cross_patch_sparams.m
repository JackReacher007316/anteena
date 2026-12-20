function plot_cross_patch_sparams(csvFile)
%PLOT_CROSS_PATCH_SPARAMS Plot CST S-parameters with a layout like the supplied graph.
%
% Exact mode (recommended): export CST data as CSV in this column order:
%   Frequency, dB(S1,1), dB(S2,1), dB(S1,2), dB(S2,2)
% Then run:
%   plot_cross_patch_sparams('C:\\path\\to\\cst_sparameters.csv')
% Or run with no input and choose the CSV in the file dialog.
%
% Demo mode (for appearance only):
%   plot_cross_patch_sparams('demo')
% The demo traces are approximate pixels digitized from the supplied screenshot.
% The screenshot visibly shows S12 and S22 only. Demo data is NOT CST output,
% measurement data, or a substitute for the exported CSV.
%
% CSV frequency is auto-converted from Hz or MHz to GHz where recognized. Export
% S-parameter magnitude in dB (not linear magnitude) from CST for exact values.

    useDemo = nargin >= 1 && (ischar(csvFile) || isstring(csvFile)) && ...
        strcmpi(strtrim(char(csvFile)), 'demo');
    if nargin < 1 || isempty(csvFile)
        [fileName, folder] = uigetfile({'*.csv;*.txt;*.dat', 'CST export (*.csv, *.txt, *.dat)'; ...
                                      '*.*', 'All files'}, ...
                                      'Choose CST S-parameter export');
        useDemo = isequal(fileName, 0);
        if ~useDemo
            csvFile = fullfile(folder, fileName);
        end
    end

    if useDemo
        [f, s12, s22] = screenshotReferenceCurves();
        s11 = nan(size(f));
        s21 = nan(size(f));
        graphSource = 'Screenshot visual reconstruction — approximate only';
        fprintf(['Using screenshot-derived example traces only. For your actual antenna graph, ' ...
                 'export CST data to CSV and run this script with that file.\n']);
    else
        [f, s11, s21, s12, s22] = readCstExport(char(csvFile));
        graphSource = sprintf('CST export: %s', char(csvFile));
    end

    fig = figure('Name', 'Cross-patch antenna — S-Parameters', ...
        'NumberTitle', 'off', 'Color', 'white', 'Position', [100 100 1120 540]);
    ax = axes('Parent', fig, 'Units', 'normalized', 'Position', [0.075 0.14 0.77 0.76], ...
        'Color', 'white', 'Box', 'on', 'FontName', 'Arial', 'FontSize', 11, ...
        'XColor', [0.12 0.12 0.12], 'YColor', [0.12 0.12 0.12], ...
        'GridColor', [0.25 0.25 0.25], 'GridAlpha', 0.85, 'LineWidth', 0.8, ...
        'GridLineStyle', '--');
    hold(ax, 'on');
    h = gobjects(0);
    labels = {};
    colors = {[0.88 0.05 0.05], [0.08 0.62 0.16], [0.08 0.16 0.88], [0.95 0.48 0.08]};
    values = {s11, s21, s12, s22};
    names = {'S1,1', 'S2,1', 'S1,2', 'S2,2'};
    for k = 1:numel(values)
        y = values{k};
        if isempty(y) || all(~isfinite(y)), continue; end
        h(end+1) = plot(ax, f, y, 'LineWidth', 1.65, 'Color', colors{k}); %#ok<AGROW>
        labels{end+1} = names{k}; %#ok<AGROW>
    end
    plot(ax, [4.3 5.3], [-40 -40], ':', 'Color', [0.35 0.35 0.35], 'HandleVisibility', 'off');
    hold(ax, 'off');
    xlim(ax, [4.3 5.3]);
    ylim(ax, [-40 0]);
    xticks(ax, 4.3:0.1:5.3);
    yticks(ax, -40:5:0);
    grid(ax, 'on');
    xlabel(ax, 'Frequency / GHz', 'FontName', 'Arial', 'FontSize', 12);
    ylabel(ax, 'dB', 'FontName', 'Arial', 'FontSize', 12);
    title(ax, 'S-Parameters [Magnitude in dB]', 'FontWeight', 'normal', 'FontSize', 13);
    if ~isempty(h)
        legend(ax, h, labels, 'Location', 'eastoutside', 'Box', 'off', 'FontSize', 11);
    end
    if useDemo
        text(ax, 0.02, 0.04, 'APPROXIMATE SCREENSHOT TRACE — NOT CST DATA', ...
            'Units', 'normalized', 'Color', [0.55 0.12 0.08], 'FontWeight', 'bold', ...
            'FontSize', 9, 'BackgroundColor', 'white', 'Margin', 3);
    else
        set(fig, 'Name', graphSource);
    end
end

function [f, s11, s21, s12, s22] = readCstExport(filePath)
    if ~isfile(filePath)
        error('plot_cross_patch_sparams:FileNotFound', 'Cannot find CST export: %s', filePath);
    end
    matrix = readmatrix(filePath);
    if isempty(matrix) || size(matrix, 2) < 5
        error('plot_cross_patch_sparams:BadCSV', ...
            ['Expected at least five numeric columns ordered as: frequency, S11, S21, ' ...
             'S12, S22. Export the CST traces in magnitude dB.']);
    end
    matrix = matrix(:, 1:5);
    matrix = matrix(all(isfinite(matrix), 2), :); % strips header and blank rows
    if size(matrix, 1) < 2
        error('plot_cross_patch_sparams:NoData', 'The CST export has fewer than two complete numeric rows.');
    end

    frequency = matrix(:, 1);
    scale = max(abs(frequency));
    if scale > 1e8
        frequency = frequency / 1e9; % Hz -> GHz
    elseif scale > 1e4
        frequency = frequency / 1e6; % kHz -> GHz
    elseif scale > 1e3
        frequency = frequency / 1e3; % MHz -> GHz
    end
    [f, order] = sort(frequency);
    traces = matrix(order, 2:5);
    s11 = traces(:, 1)'; s21 = traces(:, 2)';
    s12 = traces(:, 3)'; s22 = traces(:, 4)';
end

function [f, s12, s22] = screenshotReferenceCurves()
% 51 points sampled from the screenshot's visible blue S12 and orange S22 traces.
% Values are approximate because a raster screenshot is not the CST source data.
    pixelX = 2:22:1112;
    f = 4.3 + pixelX / 1114;
    s12 = [-19.7 -20.0 -20.6 -21.0 -21.5 -22.0 -22.4 -22.8 -23.4 -23.8 ...
           -24.3 -25.0 -25.5 -26.2 -27.0 -28.0 -29.2 -30.6 -32.1 -33.8 ...
           -35.8 -37.6 -38.0 -36.2 -33.6 -30.9 -28.8 -27.2 -26.2 -25.5 ...
           -25.1 -25.0 -25.1 -25.3 -25.8 -26.3 -26.9 -27.6 -28.7 -30.2 ...
           -32.2 -33.8 -32.8 -30.2 -27.7 -25.8 -24.9 -24.5 -24.7 -25.7 -27.3];
    s22 = [-0.7 -0.8 -0.8 -0.8 -0.8 -0.7 -0.6 -0.8 -0.8 -0.8 ...
           -0.9 -1.0 -1.0 -1.2 -1.4 -1.6 -2.0 -2.3 -2.8 -3.6 ...
           -4.8 -6.6 -9.4 -14.5 -24.3 -17.0 -10.8 -7.7 -5.7 -4.4 ...
           -3.6 -3.0 -2.7 -2.4 -2.1 -2.0 -2.0 -2.1 -2.2 -2.4 ...
           -2.9 -3.5 -4.2 -5.3 -6.7 -8.3 -9.0 -8.6 -7.3 -6.0 -5.0];
end
