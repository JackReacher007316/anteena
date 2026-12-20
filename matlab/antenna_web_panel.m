function fig = antenna_web_panel(varargin)
%ANTENNA_WEB_PANEL  MATLAB panel that imports live dashboard antenna inputs.
%
% Start dashboard/bridge_server.py, click CONNECT MATLAB (LIVE) on the website,
% then run this function in MATLAB. It polls data/user_input.json and displays
% each new website antenna type and parameter set. It uses antenna_model.m,
% an analytical reference engine; it does NOT run CST/HFSS full-wave simulation.
%
% Optional input: JSON path, e.g. antenna_web_panel('C:\\project\\data\\user_input.json')

    here = fileparts(mfilename('fullpath'));
    projectRoot = fileparts(here);
    inputFile = fullfile(projectRoot, 'data', 'user_input.json');
    if nargin >= 1 && ~isempty(varargin{1}), inputFile = char(varargin{1}); end

    keys = antenna_model('list');
    if isstring(keys), keys = cellstr(keys); end
    keys{end+1} = 'custom';  % Website's user-defined review/sweep payload.
    names = cell(size(keys));
    for k = 1:numel(keys)-1
        [~, info] = antenna_model(keys{k});
        names{k} = info.name;
    end
    names{end} = 'Custom design (website review)';

    cBg = [0.075 0.09 0.13]; cPanel = [0.11 0.14 0.20];
    cText = [0.92 0.95 0.98]; cCyan = [0.20 0.82 0.96]; cGreen = [0.20 0.85 0.55];
    fig = figure('Name', 'Anteena Website-to-MATLAB Control Panel', ...
        'NumberTitle', 'off', 'Color', cBg, 'MenuBar', 'none', 'ToolBar', 'figure', ...
        'Units', 'pixels', 'Position', [80 80 1320 790], 'Resize', 'on');
    movegui(fig, 'center');
    state = struct('cfg', [], 'seq', NaN, 'session', '', 'timer', []);

    left = uipanel('Parent', fig, 'Title', ' WEBSITE INPUTS ', 'FontWeight', 'bold', ...
        'ForegroundColor', cCyan, 'BackgroundColor', cPanel, 'Units', 'normalized', ...
        'Position', [0.015 0.025 0.325 0.95]);
    uicontrol(left, 'Style', 'text', 'String', 'Antenna topology', 'BackgroundColor', cPanel, ...
        'ForegroundColor', cText, 'HorizontalAlignment', 'left', 'FontWeight', 'bold', ...
        'Units', 'normalized', 'Position', [0.05 0.925 0.9 0.035]);
    ddAntenna = uicontrol(left, 'Style', 'popupmenu', 'String', names, ...
        'BackgroundColor', [0.15 0.18 0.25], 'ForegroundColor', cText, 'FontSize', 10, ...
        'Units', 'normalized', 'Position', [0.05 0.88 0.9 0.045], 'Callback', @onAntennaChanged);
    uicontrol(left, 'Style', 'text', 'String', 'Website parameter values (editable)', ...
        'BackgroundColor', cPanel, 'ForegroundColor', cText, 'HorizontalAlignment', 'left', ...
        'FontWeight', 'bold', 'Units', 'normalized', 'Position', [0.05 0.825 0.9 0.035]);
    tbl = uitable('Parent', left, 'Data', cell(0,2), 'ColumnName', {'Parameter', 'Value'}, ...
        'ColumnEditable', [false true], 'ColumnWidth', {155 95}, 'Units', 'normalized', ...
        'Position', [0.05 0.27 0.9 0.54], 'CellEditCallback', @onTableEdited);
    uicontrol(left, 'Style', 'pushbutton', 'String', 'IMPORT LATEST WEBSITE INPUT', ...
        'FontWeight', 'bold', 'BackgroundColor', [0.12 0.39 0.70], 'ForegroundColor', [1 1 1], ...
        'Units', 'normalized', 'Position', [0.05 0.195 0.9 0.055], 'Callback', @onSyncNow);
    uicontrol(left, 'Style', 'pushbutton', 'String', 'UPDATE MATLAB MODEL & GRAPH', ...
        'FontWeight', 'bold', 'BackgroundColor', [0.08 0.62 0.38], 'ForegroundColor', [1 1 1], ...
        'Units', 'normalized', 'Position', [0.05 0.12 0.9 0.055], 'Callback', @onRun);
    chkAuto = uicontrol(left, 'Style', 'checkbox', ...
        'String', 'Auto-import website changes (1 s)', 'Value', 1, 'BackgroundColor', cPanel, ...
        'ForegroundColor', cText, 'Units', 'normalized', 'Position', [0.05 0.075 0.9 0.035]);
    status = uicontrol(left, 'Style', 'text', 'String', 'Waiting for website input file...', ...
        'BackgroundColor', cPanel, 'ForegroundColor', [1 0.78 0.28], 'HorizontalAlignment', 'left', ...
        'FontSize', 9, 'Units', 'normalized', 'Position', [0.05 0.015 0.9 0.05]);

    ax = axes('Parent', fig, 'Units', 'normalized', 'Position', [0.39 0.43 0.58 0.51], ...
        'Color', cPanel, 'XColor', cText, 'YColor', cText, 'GridColor', [0.38 0.42 0.5]);
    grid(ax, 'on'); xlabel(ax, 'Frequency (GHz)', 'Color', cText); ylabel(ax, 'S_{11} (dB)', 'Color', cText);
    title(ax, 'MATLAB analytical reference (not CST full-wave)', 'Color', cText, 'FontWeight', 'bold');
    metrics = uicontrol(fig, 'Style', 'text', 'String', ...
        'Website values will appear here. Start the local bridge, then click CONNECT MATLAB (LIVE) on the website.', ...
        'BackgroundColor', cPanel, 'ForegroundColor', cText, 'HorizontalAlignment', 'left', ...
        'FontName', 'Consolas', 'FontSize', 10, 'Units', 'normalized', ...
        'Position', [0.39 0.055 0.58 0.31]);

    state.cfg = struct('antenna', keys{1}, 'model', 'gpr', 'params', struct());
    populateParameters(state.cfg);
    if exist(inputFile, 'file'), importLatest(false); else, onRun(); end
    state.timer = timer('Name', 'AnteenaWebsitePanelSync', 'ExecutionMode', 'fixedSpacing', ...
        'Period', 1, 'BusyMode', 'drop', 'TimerFcn', @onTimer);
    start(state.timer);
    set(fig, 'CloseRequestFcn', @onClose);
    setappdata(fig, 'AnteenaWebPanelState', state);

    function onTimer(~, ~)
        if isgraphics(fig) && get(chkAuto, 'Value'), importLatest(false); end
    end
    function onSyncNow(~, ~), importLatest(true); end

    function importLatest(showNoChange)
        if ~exist(inputFile, 'file')
            set(status, 'String', sprintf('No website payload yet. Expected: %s', inputFile), ...
                'ForegroundColor', [1 0.72 0.24]); return;
        end
        try
            cfg = jsondecode(fileread(inputFile));
            seq = NaN; session = '';
            if isfield(cfg, 'seq'), seq = double(cfg.seq); end
            if isfield(cfg, 'session'), session = char(cfg.session); end
            isNew = ~isequaln(seq, state.seq) || ~strcmp(session, state.session);
            if ~isNew
                if showNoChange
                    set(status, 'String', sprintf('No newer website input. Latest sequence: %g', seq), ...
                        'ForegroundColor', cGreen);
                end
                return;
            end
            state.cfg = cfg; state.seq = seq; state.session = session;
            key = lower(char(getField(cfg, 'antenna', keys{1})));
            idx = find(strcmp(keys, key), 1);
            if strcmp(key, 'custom')
                idx = find(strcmp(keys, 'custom'), 1);
                if isempty(idx), idx = 1; end
            end
            if ~isempty(idx), set(ddAntenna, 'Value', idx); end
            populateParameters(cfg);
            onRun();
            label = char(getField(cfg, 'antenna_name', key));
            set(status, 'String', sprintf('IMPORTED website input #%g · %s · %s', ...
                seq, label, datestr(now, 'HH:MM:SS')), 'ForegroundColor', cGreen);
        catch err
            set(status, 'String', ['Import error: ' err.message], 'ForegroundColor', [1 0.45 0.4]);
        end
    end

    function populateParameters(cfg)
        key = lower(char(getField(cfg, 'antenna', keys{get(ddAntenna, 'Value')})));
        if strcmp(key, 'custom')
            review = getField(cfg, 'review', struct());
            data = {'Antenna', char(getField(cfg, 'antenna_name', 'Custom design')); ...
                    'Description', char(getField(review, 'description', '')); ...
                    'Detected type', char(getField(review, 'detected_type', 'Not provided')); ...
                    'Confidence', getField(review, 'type_confidence', NaN); ...
                    'Detection basis', char(getField(review, 'detection_basis', 'Not provided')); ...
                    'Files', strjoin(asCell(getField(review, 'files', {})), ', ')};
            profiles = getField(review, 'image_profiles', struct([]));
            if isstruct(profiles)
                for m = 1:numel(profiles)
                    profile = profiles(m);
                    item = sprintf('%s · %gx%g · foreground %.3f', ...
                        char(getField(profile, 'name', sprintf('image %d', m))), ...
                        getField(profile, 'width', NaN), getField(profile, 'height', NaN), ...
                        getField(profile, 'foreground_ratio', NaN));
                    data(end+1,:) = {sprintf('Image profile %d', m), item}; %#ok<AGROW>
                end
            end
            measurements = getField(review, 'measurements', struct());
            if isstruct(measurements)
                mnames = fieldnames(measurements);
                for m = 1:numel(mnames)
                    val = measurements.(mnames{m});
                    if isnumeric(val) && isscalar(val), shown = val;
                    elseif ischar(val) || isstring(val), shown = char(val);
                    else, shown = mat2str(val); end
                    data(end+1,:) = {['Measurement: ' mnames{m}], shown}; %#ok<AGROW>
                end
            end
            xf = getField(review, 'trace_f_GHz', []);
            ys = getField(review, 'trace_s11_dB', []);
            if isnumeric(xf) && isnumeric(ys) && ~isempty(xf) && numel(xf) == numel(ys)
                data(end+1,:) = {'Uploaded S11 sweep points', numel(xf)};
            end
            set(tbl, 'Data', data); return;
        end
        if ~any(strcmp(keys, key)), key = keys{1}; end
        [~, info] = antenna_model(key);
        params = getField(cfg, 'params', info.defaults);
        if ~isstruct(params), params = info.defaults; end
        pnames = fieldnames(info.defaults); data = cell(numel(pnames), 2);
        for j = 1:numel(pnames)
            nm = pnames{j}; data{j,1} = nm; value = info.defaults.(nm);
            if isfield(params, nm) && isnumeric(params.(nm)) && isscalar(params.(nm)), value = params.(nm); end
            data{j,2} = value;
        end
        set(tbl, 'Data', data);
    end

    function onAntennaChanged(~, ~)
        idx = get(ddAntenna, 'Value'); key = keys{idx};
        state.cfg = struct('antenna', key, 'model', 'gpr', 'params', struct());
        populateParameters(state.cfg);
        set(status, 'String', ['Selected locally: ' names{idx} '. Click UPDATE MATLAB MODEL & GRAPH.'], ...
            'ForegroundColor', [1 0.78 0.28]);
    end
    function onTableEdited(~, ~)
        set(status, 'String', 'Parameter edited locally. Click UPDATE MATLAB MODEL & GRAPH.', ...
            'ForegroundColor', [1 0.78 0.28]);
    end

    function onRun(~, ~)
        try
            idx = get(ddAntenna, 'Value'); key = keys{idx};
            if strcmp(key, 'custom')
                review = getField(state.cfg, 'review', struct());
                xf = getField(review, 'trace_f_GHz', []);
                ys = getField(review, 'trace_s11_dB', []);
                cla(ax);
                if isnumeric(xf) && isnumeric(ys) && ~isempty(xf) && numel(xf) == numel(ys)
                    plot(ax, xf(:), ys(:), 'Color', cCyan, 'LineWidth', 1.8);
                    grid(ax, 'on'); xlabel(ax, 'Frequency (GHz)', 'Color', cText);
                    ylabel(ax, 'S_{11} (dB)', 'Color', cText);
                    title(ax, 'Website-uploaded sweep (as supplied; not simulated)', ...
                        'Color', cText, 'Interpreter', 'none');
                    curveText = sprintf('Uploaded S11 sweep: %d points. Displayed as supplied; not a MATLAB prediction.', numel(xf));
                else
                    title(ax, 'Custom design · no RF sweep provided', 'Color', cText);
                    curveText = 'No numeric frequency/S11 sweep was included in this website payload.';
                end
                desc = char(getField(review, 'description', ''));
                detected = char(getField(review, 'detected_type', 'Not provided'));
                set(metrics, 'String', sprintf(['SOURCE: Dashboard website\nANTENNA: %s\nMODEL LABEL: custom review\nINPUT SEQ: %g\n' ...
                    'IDENTIFICATION: %s\n\n%s\n\nDescription:\n%s\n\n' ...
                    'No numerical antenna model is available for arbitrary custom geometry. See the parameter table for measurements and uploaded files.'], ...
                    char(getField(state.cfg, 'antenna_name', 'User-defined antenna')), state.seq, detected, curveText, desc));
                set(status, 'String', 'Custom website design imported; no analytical model computed.', ...
                    'ForegroundColor', [1 0.78 0.28]);
                return;
            end
            params = tableParams();
            [out, info] = antenna_model(key, params);
            [f, s11] = antenna_s11_curve(key, out, info.freq_range, 301);
            cla(ax);
            plot(ax, f, s11, 'Color', cCyan, 'LineWidth', 2.2, 'DisplayName', 'MATLAB analytical reference');
            hold(ax, 'on');
            plot(ax, [f(1) f(end)], [-10 -10], '--r', 'LineWidth', 1.1, 'DisplayName', '-10 dB reference');
            plot(ax, out.Fr, out.S11, 'o', 'MarkerFaceColor', cGreen, 'MarkerEdgeColor', 'w', ...
                'DisplayName', 'MATLAB model point');
            hold(ax, 'off'); grid(ax, 'on'); xlim(ax, info.freq_range);
            ylim(ax, [min(-45, min(s11)-3) 0]); xlabel(ax, 'Frequency (GHz)', 'Color', cText);
            ylabel(ax, 'S_{11} (dB)', 'Color', cText);
            title(ax, sprintf('%s · MATLAB analytical reference', info.name), ...
                'Color', cText, 'FontWeight', 'bold', 'Interpreter', 'none');
            legend(ax, 'Location', 'southwest', 'TextColor', cText, 'Color', cPanel, 'EdgeColor', [0.4 0.45 0.55]);

            checks = 'No website numeric comparison in current payload.';
            website = getField(state.cfg, 'dashboard', struct());
            physics = getField(website, 'physics', struct());
            if isstruct(physics) && ~isempty(fieldnames(physics))
                try, report = verify_web_input(state.cfg); checks = report.summary;
                catch verifyErr, checks = ['Comparison unavailable: ' verifyErr.message]; end
            end
            modelName = char(getField(state.cfg, 'model', 'local/manual'));
            if isnan(state.seq), seqText = 'manual/local'; else, seqText = sprintf('%g', state.seq); end
            pnames = fieldnames(info.params); lines = cell(numel(pnames),1);
            for j = 1:numel(pnames), lines{j} = sprintf('  %-18s %g', pnames{j}, info.params.(pnames{j})); end
            reportText = sprintf(['SOURCE: %s\nANTENNA: %s\nMODEL LABEL: %s\nINPUT SEQ: %s\n\n' ...
                'MATLAB REFERENCE RESULTS\n  Resonance: %.4f GHz\n  S11: %.2f dB\n  Gain: %.2f dBi\n  BW: %.4f GHz\n\n' ...
                'WEBSITE CHECK: %s\n\nINPUT PARAMETERS\n%s\n\n' ...
                'Note: antenna_model is an analytical reference, not CST/HFSS full-wave simulation.'], ...
                inputSource(), info.name, modelName, seqText, out.Fr, out.S11, ...
                getField(out, 'Gain', NaN), getField(out, 'BW', NaN), checks, strjoin(lines, '\n'));
            set(metrics, 'String', reportText);
            set(status, 'String', 'MATLAB model updated.', 'ForegroundColor', cGreen);
        catch err
            set(status, 'String', ['Model error: ' err.message], 'ForegroundColor', [1 0.45 0.4]);
        end
    end

    function params = tableParams()
        data = get(tbl, 'Data'); params = struct();
        for j = 1:size(data,1)
            nm = char(data{j,1}); value = data{j,2};
            if ischar(value) || isstring(value), value = str2double(value); end
            if isnumeric(value) && isscalar(value) && isfinite(value), params.(nm) = double(value); end
        end
    end
    function src = inputSource()
        if isfield(state.cfg, 'seq'), src = 'Dashboard website'; else, src = 'MATLAB panel'; end
    end
    function onClose(~, ~)
        try
            if ~isempty(state.timer) && isvalid(state.timer), stop(state.timer); delete(state.timer); end
        catch
        end
        delete(fig);
    end
end

function value = getField(s, name, fallback)
    value = fallback;
    if isstruct(s) && isfield(s, name) && ~isempty(s.(name)), value = s.(name); end
end

function result = asCell(value)
    if isempty(value), result = {}; elseif iscell(value), result = value;
    elseif isstring(value), result = cellstr(value); elseif ischar(value), result = {value};
    else, result = {char(string(value))}; end
end
