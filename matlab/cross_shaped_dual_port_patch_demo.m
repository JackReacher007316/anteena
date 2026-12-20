%% Cross-shaped dual-polarized patch antenna: Antenna Toolbox full-wave demo
% Reconstructs an APPROXIMATE geometry from the supplied CST screenshots.
% This is a real Antenna Toolbox EM solve, not a fit to the screenshot.
% Exact curves will differ until the original slot/feed geometry is known.
%
% Requires: MATLAB + Antenna Toolbox.
% Run this file from MATLAB. For exact CST comparison, export the original
% CST project as Touchstone (.s2p) and use that measured/simulated data instead.

clear; clc; close all;

if ~license('test','Antenna_Toolbox')
    error(['Antenna Toolbox is required for a full-wave EM solve. ', ...
        'Base MATLAB alone cannot calculate this antenna''s S-parameters or pattern.']);
end

%% Dimensions inferred from the provided images (edit these to match CST)
boardXY       = 90e-3;      % 90 x 90 mm ground/PCB
patchSpan     = 68e-3;      % cross overall span
armWidth      = 22e-3;      % assumed cross arm width (not legible in screenshots)
slotSide      = 7.5e-3;     % assumed central square slot side
slotOffset    = 4.5e-3;     % assumed slot center offset from antenna center
substrateH    = 1.5e-3;
copperT       = 35e-6;
epsilonR      = 2.2;
lossTangent   = 7e-4;
feedDiameter  = 1.0e-3;     % assumed coax probe diameter

% Two feeds transcribed from the screenshot notes: (0,-32) and (+32,0) mm.
feedXY = [0,       -32e-3; ...
          32e-3,     0   ];

%% Build the cross patch and subtract four square slots
horizontalArm = antenna.Rectangle('Length', patchSpan, ...
                                  'Width', armWidth);
verticalArm   = antenna.Rectangle('Length', armWidth, ...
                                  'Width', patchSpan);
patch = horizontalArm + verticalArm;

slotCenters = slotOffset .* [-1 -1; -1 1; 1 -1; 1 1];
for k = 1:size(slotCenters,1)
    slot = antenna.Rectangle('Length', slotSide, ...
                              'Width', slotSide, ...
                              'Center', slotCenters(k,:));
    patch = patch - slot;
end

board = antenna.Rectangle('Length', boardXY, 'Width', boardXY);
ground = antenna.Rectangle('Length', boardXY, 'Width', boardXY);
substrate = dielectric('Name', 'F4BME220-approx', ...
    'EpsilonR', epsilonR, 'LossTangent', lossTangent, ...
    'Thickness', substrateH);

ant = pcbStack;
ant.Name = 'Cross-shaped dual-port patch (approximate)';
ant.BoardShape = board;
ant.BoardThickness = substrateH;
ant.Layers = {patch, substrate, ground};
ant.FeedLocations = [feedXY(1,:), 1, 3; ...
                     feedXY(2,:), 1, 3];
ant.FeedDiameter = feedDiameter;
ant.Conductor = metal('Copper');
ant.Conductor.Thickness = copperT;

%% Inspect the constructed stack
figure('Name','Approximate antenna geometry','Color','w');
show(ant);
title('Approximate cross patch, substrate, ground, and two probe feeds');

%% Two-port S-parameter sweep, same frequency span and axes as your screenshot
freq = linspace(4.3e9, 5.3e9, 101); % 4.3 to 5.3 GHz, 10 MHz steps
sp = sparameters(ant, freq, 50);
S = sp.Parameters;
fGHz = freq / 1e9;
S11dB = 20*log10(max(abs(squeeze(S(1,1,:))), 1e-12));
S21dB = 20*log10(max(abs(squeeze(S(2,1,:))), 1e-12));
S12dB = 20*log10(max(abs(squeeze(S(1,2,:))), 1e-12));
S22dB = 20*log10(max(abs(squeeze(S(2,2,:))), 1e-12));

figure('Name','Two-port S parameters','Color','w','Position',[100 100 1120 540]);
ax = axes('Position',[0.075 0.14 0.77 0.76], 'FontName','Arial', ...
    'FontSize',11, 'Box','on', 'GridLineStyle','--', 'GridAlpha',0.85);
h11 = plot(ax, fGHz, S11dB, 'Color',[0.88 0.05 0.05], 'LineWidth',1.6); hold(ax,'on');
h21 = plot(ax, fGHz, S21dB, 'Color',[0.08 0.62 0.16], 'LineWidth',1.6);
h12 = plot(ax, fGHz, S12dB, 'Color',[0.08 0.16 0.88], 'LineWidth',1.6);
h22 = plot(ax, fGHz, S22dB, 'Color',[0.95 0.48 0.08], 'LineWidth',1.6);
hold(ax,'off');
grid(ax,'on'); xlim(ax,[4.3 5.3]); ylim(ax,[-40 0]);
xticks(ax,4.3:0.1:5.3); yticks(ax,-40:5:0);
xlabel(ax,'Frequency / GHz'); ylabel(ax,'dB');
title(ax,'S-Parameters [Magnitude in dB]','FontWeight','normal');
legend(ax,[h11 h21 h12 h22],{'S1,1','S2,1','S1,2','S2,2'}, ...
    'Location','eastoutside','Box','off');

s11dB = 20*log10(max(abs(squeeze(S(1,1,:))),1e-12));
s22dB = 20*log10(max(abs(squeeze(S(2,2,:))),1e-12));
[~,i1] = min(s11dB);
[~,i2] = min(s22dB);
fprintf('Port 1 minimum |S11|: %.2f dB at %.4f GHz\n', s11dB(i1), fGHz(i1));
fprintf('Port 2 minimum |S22|: %.2f dB at %.4f GHz\n', s22dB(i2), fGHz(i2));
fprintf('Isolation |S21| at 4.8 GHz: %.2f dB\n', ...
    20*log10(max(abs(S(2,1,find(abs(fGHz-4.8)==min(abs(fGHz-4.8)),1))),1e-12)));

%% Port-2 far-field directivity near 4.8 GHz
% Use only feed 2 for this plot so the result is not a two-port superposition.
port2Ant = ant;
port2Ant.FeedLocations = ant.FeedLocations(2,:);
figure('Name','Port 2 far field','Color','w');
pattern(port2Ant, 4.8e9, 'Type', 'directivity');
title('Port 2 directivity at 4.8 GHz (Antenna Toolbox solve)');

%% Save numerical two-port data for later comparison
writematrix([fGHz(:), ...
    20*log10(max(abs(squeeze(S(1,1,:))),1e-12)), ...
    20*log10(max(abs(squeeze(S(2,1,:))),1e-12)), ...
    20*log10(max(abs(squeeze(S(1,2,:))),1e-12)), ...
    20*log10(max(abs(squeeze(S(2,2,:))),1e-12))], ...
    'cross_patch_sparameters_db.csv');

disp('Saved two-port sweep to cross_patch_sparameters_db.csv');
disp('These are results for the approximate parameters in this script; compare/tune against CST.');
